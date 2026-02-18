#!/usr/bin/env node
// Release Cinema v1.0 — AI-narrated cinematic release trailers (zero npm deps)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// -------- import modules --------
import {
  run, isGitRepo, isRepo, resolveRange, resolveRangeForRepo,
  parseCommits, parseCommitsForRepo, filesChanged, filesChangedForRepo,
  diffStats
} from '../src/analyzer/git.mjs';
import {
  analyze as fullAnalyze, topDirectories, aggregateContributors,
  detectNewContributors
} from '../src/analyzer/stats.mjs';
import { groupCommits, prioritizedGroups } from '../src/analyzer/grouper.mjs';
import { generateFallbackScript } from '../src/narrator/fallback.mjs';
import { generateWithGemini } from '../src/narrator/generate.mjs';
import { readCache, writeCache } from '../src/narrator/cache.mjs';
import { loadTheme } from '../src/themes/loader.mjs';
import { renderAllScenes, writeCardFrameLegacy } from '../src/renderer/frames.mjs';
import { compile, compileLegacy } from '../src/renderer/compile.mjs';
import { applyBranding, parseBrandFlags } from '../src/branding.mjs';
import { parseFlags, parseCommand, usage, coerceArray } from '../src/cli.mjs';

// -------- helpers --------
function fail(msg) { console.error(`✗ ${msg}`); process.exit(1); }
function q(s) { return '"' + String(s).replace(/([\"\\\\$`])/g, '\\$1') + '"'; }

let _mc = null;
function mc() {
  if (_mc !== null) return _mc;
  try { cp.execSync('magick --version', { stdio: 'pipe' }); _mc = 'magick'; }
  catch { _mc = 'convert'; }
  return _mc;
}

function ensureTools() {
  try { run(`${mc()} --version`); } catch { fail('ImageMagick not found. Install via: brew install imagemagick'); }
  try { run('ffmpeg -version'); } catch { fail('ffmpeg not found. Install via: brew install ffmpeg'); }
}

// -------- parse args --------
const argv = process.argv.slice(2);
const cmd = parseCommand(argv);
const flags = parseFlags(argv);

if (flags.help || flags.h) { usage(); process.exit(0); }

// -------- sim (TTY frames) --------
function writeTTYImage(text, outPath, theme) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-'));
  const W = theme.width || 1280;
  const H = theme.height || 720;
  const body = String(text);

  const base = path.join(tmp, 'base.png');
  run([mc(), '-size', `${W}x${H}`, `xc:${theme.bg}`, q(base)].join(' '));
  const cap = path.join(tmp, 'cap.png');
  run([mc(), '-background', 'none', '-fill', q(theme.fg), '-font', q(theme.mono),
    '-pointsize', '28', q('caption:' + body), q(cap)].join(' '));
  run([mc(), q(base), q(cap), '-gravity', 'northwest', '-geometry', '+40+40', '-composite', q(outPath)].join(' '));

  const { brand, watermark } = parseBrandFlags(flags);
  applyBranding(outPath, brand, watermark, theme);
  fs.rmSync(tmp, { recursive: true, force: true });
}

function drawTTY(lines, frameNo, outDir, theme) {
  const text = Array.isArray(lines) ? lines.join('\n') : String(lines);
  const out = path.join(outDir, `frame_${String(frameNo).padStart(4, '0')}.png`);
  writeTTYImage(text, out, theme);
  return out;
}

// -------- commands --------

async function renderCmd(flags) {
  if (!isGitRepo()) fail('Not a git repository.');
  ensureTools();

  const theme = loadTheme(flags);
  const outDir = flags['out-dir'] ? String(flags['out-dir']) : 'assets';
  fs.mkdirSync(outDir, { recursive: true });

  const { from, to } = resolveRange(flags);

  // Full analysis
  const analysis = fullAnalyze(from, to, { run, parseCommits, filesChanged, diffStats });

  // Generate narrative script (LLM → fallback)
  const apiKey = flags['api-key'] || process.env.GEMINI_API_KEY || process.env.RELEASE_CINEMA_LLM_KEY;
  const narratorMode = String(flags.narrator || 'auto');

  let sceneScript;

  // Check cache first
  const cached = readCache(analysis);
  if (cached) {
    console.log('⚡ Using cached narration');
    sceneScript = cached;
  } else if (narratorMode === 'none') {
    console.log('📝 Using template narration (no LLM)');
    sceneScript = generateFallbackScript(analysis);
  } else if (apiKey && narratorMode !== 'none') {
    console.log('🤖 Generating AI narration via Gemini…');
    sceneScript = await generateWithGemini(analysis, apiKey);
    if (!sceneScript) {
      console.log('⚠ Gemini narration failed, falling back to template narration');
      sceneScript = generateFallbackScript(analysis);
    } else {
      writeCache(analysis, sceneScript);
    }
  } else {
    console.log('📝 Using template narration (set GEMINI_API_KEY for AI narration)');
    sceneScript = generateFallbackScript(analysis);
  }

  console.log(`🎬 Rendering ${sceneScript.length} scenes…`);

  // Render SVG scenes → PNG frames
  const { brand, watermark } = parseBrandFlags(flags);
  const framePaths = renderAllScenes(sceneScript, theme, outDir, { brand, watermark });

  // Compile to MP4 + GIF
  const transition = String(flags.transition || 'fade');
  const transitionDuration = Number(flags['transition-duration'] ?? 0.5);
  const slideSeconds = Math.max(1, Number(flags['slide-seconds'] ?? 3));
  const fps = Math.max(1, Number(flags.fps ?? 30));

  const { gif, mp4 } = compile(framePaths, outDir, {
    slideSeconds, fps, transition, transitionDuration
  });

  console.log(`✓ Wrote ${gif}`);
  console.log(`✓ Wrote ${mp4}`);
}

async function multiCmd(flags) {
  ensureTools();
  const theme = loadTheme(flags);
  const outDir = flags['out-dir'] ? String(flags['out-dir']) : 'assets';
  fs.mkdirSync(outDir, { recursive: true });

  const list = coerceArray(flags.repos)
    .flatMap(s => String(s).split(','))
    .map(s => s.trim()).filter(Boolean);
  if (list.length < 2) fail('Provide at least two repos via --repos ../repoA,../repoB.');

  // Aggregate analysis from all repos
  const allAnalyses = [];
  for (const repo of list) {
    const repoAbs = path.resolve(repo);
    const repoName = path.basename(repoAbs);
    if (!fs.existsSync(repoAbs) || !isRepo(repoAbs)) {
      console.warn(`⚠ Skipping ${repoName}: not a git repository`);
      continue;
    }
    const range = resolveRangeForRepo(repoAbs, flags.auto ? { auto: true } : { from: flags.from, to: flags.to });
    const commits = parseCommitsForRepo(repoAbs, range.from, range.to);
    const files = filesChangedForRepo(repoAbs, range.from, range.to);
    const topDirs = topDirectories(files);
    const contributors = aggregateContributors(commits);

    allAnalyses.push({
      repo: repoName, range, commits, files, topDirs, contributors,
      stats: { commits: commits.length, files: files.length, dirs: topDirs.length }
    });
  }

  // Generate per-repo narration and render
  const { brand, watermark } = parseBrandFlags(flags);
  const allFrames = [];

  for (const a of allAnalyses) {
    const analysis = {
      range: a.range, stats: a.stats,
      topCommits: a.commits.slice(0, 5).map(({ sha, author, date, subject }) => ({ sha, author, date, subject })),
      contributors: a.contributors, newContributors: [], topDirs: a.topDirs,
    };
    const script = generateFallbackScript(analysis);
    const frames = renderAllScenes(script, theme, outDir, { brand, watermark });
    allFrames.push(...frames);
  }

  const transition = String(flags.transition || 'fade');
  const transitionDuration = Number(flags['transition-duration'] ?? 0.5);
  const slideSeconds = Math.max(1, Number(flags['slide-seconds'] ?? 3));
  const fps = Math.max(1, Number(flags.fps ?? 30));

  const { gif, mp4 } = compile(allFrames, outDir, {
    slideSeconds, fps, transition, transitionDuration
  });

  console.log(`✓ Wrote ${gif}`);
  console.log(`✓ Wrote ${mp4}`);
}

function analyzeCmd(flags) {
  if (!isGitRepo()) fail('Not a git repository.');
  const { from, to } = resolveRange(flags);
  const analysis = fullAnalyze(from, to, { run, parseCommits, filesChanged, diffStats });
  console.log(JSON.stringify(analysis, null, 2));
}

function simulateCmd(flags) {
  ensureTools();
  const theme = loadTheme(flags);
  const out = flags.out ? String(flags.out) : 'assets/cli_sim.gif';
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const osTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-'));
  let f = 0;

  function draw(text) { drawTTY([text], ++f, osTmp, theme); }
  function typeLine(prefix, text) {
    for (let i = 1; i <= text.length; i += 2) draw(`${prefix}${text.slice(0, i)}_`);
    draw(`${prefix}${text}`);
  }
  function pause(lines, frames = 8) {
    for (let i = 0; i < frames; i++) drawTTY(lines, ++f, osTmp, theme);
  }

  typeLine('$ ', 'git tag -a vX.Y.Z -m "release: vX.Y.Z"');
  typeLine('$ ', 'git push origin vX.Y.Z');
  pause(['# GitHub Actions', '• build … running']);
  pause(['# GitHub Actions', '✔ build … passed']);
  pause(['# GitHub Actions', '• publish to npm … running']);
  pause(['# GitHub Actions', '✔ publish to npm … done']);
  pause(['# GitHub Actions', '• attach trailer … running']);
  pause(['# GitHub Actions', '✔ attach trailer … done']);

  run(`magick -delay 12 -loop 0 '${osTmp}/frame_*.png' ${q(out)}`);
  console.log(`✓ Wrote ${out}`);
  fs.rmSync(osTmp, { recursive: true, force: true });
}

// -------- dispatch --------
const isMain = (() => {
  try {
    const thisFile = fileURLToPath(import.meta.url);
    const invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
    return thisFile === invoked;
  } catch { return true; }
})();

if (isMain) {
  (async () => {
    try {
      if (cmd === 'analyze') analyzeCmd(flags);
      else if (cmd === 'render') await renderCmd(flags);
      else if (cmd === 'multi') await multiCmd(flags);
      else if (cmd === 'simulate') simulateCmd(flags);
      else { usage(); process.exit(1); }
    } catch (e) {
      console.error(e.message || String(e));
      process.exit(2);
    }
  })();
}
