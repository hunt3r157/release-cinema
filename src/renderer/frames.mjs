// Release Cinema — frame rendering pipeline
// Converts SVG scene strings → PNG files via rsvg-convert or ImageMagick.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import { run } from '../analyzer/git.mjs';
import { applyBranding } from '../branding.mjs';
import { SCENE_REGISTRY } from './svg/templates.mjs';
import { interpolateFrames } from './svg/easing.mjs';

function q(s) { return '"' + String(s).replace(/([\"\\\\$`])/g, '\\$1') + '"'; }

/** Detect which tools are available. */
let _hasRsvg = null;
let _magickCmd = null;

function hasRsvgConvert() {
    if (_hasRsvg !== null) return _hasRsvg;
    try { cp.execSync('rsvg-convert --version', { stdio: 'pipe' }); _hasRsvg = true; } catch { _hasRsvg = false; }
    return _hasRsvg;
}

function magickCmd() {
    if (_magickCmd !== null) return _magickCmd;
    try { cp.execSync('magick --version', { stdio: 'pipe' }); _magickCmd = 'magick'; }
    catch {
        try { cp.execSync('convert --version', { stdio: 'pipe' }); _magickCmd = 'convert'; }
        catch { _magickCmd = 'magick'; }
    }
    return _magickCmd;
}

function magickIdentify() {
    return magickCmd() === 'magick' ? 'magick identify' : 'identify';
}

/**
 * Render a single SVG string to a PNG file.
 * Prefers rsvg-convert for accurate text/gradient rendering.
 * Falls back to ImageMagick if rsvg-convert is not installed.
 */
export function svgToPng(svgString, outPath, opts = {}) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-'));
    try {
        const svgPath = path.join(tmp, 'scene.svg');
        fs.writeFileSync(svgPath, svgString);

        if (hasRsvgConvert()) {
            // rsvg-convert: best quality for SVG with text, gradients, filters
            const w = opts.width || 1280;
            const h = opts.height || 720;
            run(`rsvg-convert -w ${w} -h ${h} -o ${q(outPath)} ${q(svgPath)}`);
        } else {
            // Fallback: ImageMagick
            const density = opts.density || 150;
            run(`${magickCmd()} -density ${density} -background none ${q(svgPath)} ${q(outPath)}`);
        }
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}

/**
 * Render all scenes in a script to numbered PNG frames.
 * Generates multiple frames per scene for animated elements (counters, charts).
 *
 * @param {Array} sceneScript - array of { scene, narration, data }
 * @param {object} theme - theme config
 * @param {string} outDir - directory to write frame PNGs
 * @param {object} opts - { framesPerScene, brand, watermark }
 * @returns {string[]} array of frame file paths
 */
export function renderAllScenes(sceneScript, theme, outDir, opts = {}) {
    const framesPerScene = opts.framesPerScene || 1;
    const framePaths = [];
    let frameNum = 0;
    const W = theme.width || 1280;
    const H = theme.height || 720;

    for (const scene of sceneScript) {
        const renderFn = SCENE_REGISTRY[scene.scene];
        if (!renderFn) {
            console.warn(`Unknown scene type: ${scene.scene}, skipping`);
            continue;
        }

        if (framesPerScene > 1 && (scene.scene === 'stats' || scene.scene === 'heatmap')) {
            // Animated scenes: render multiple frames with progress
            const progressValues = interpolateFrames(1, framesPerScene);
            for (const progress of progressValues) {
                const svg = renderFn(scene, theme, { progress, width: W, height: H });
                const framePath = path.join(outDir, `frame_${String(frameNum).padStart(4, '0')}.png`);
                svgToPng(svg, framePath, { width: W, height: H });
                if (opts.brand || opts.watermark) {
                    applyBranding(framePath, opts.brand, opts.watermark, theme);
                }
                framePaths.push(framePath);
                frameNum++;
            }
        } else {
            // Static scenes: single frame (held for duration by ffmpeg)
            const svg = renderFn(scene, theme, { progress: 1, width: W, height: H });
            const framePath = path.join(outDir, `frame_${String(frameNum).padStart(4, '0')}.png`);
            svgToPng(svg, framePath, { width: W, height: H });
            if (opts.brand || opts.watermark) {
                applyBranding(framePath, opts.brand, opts.watermark, theme);
            }
            framePaths.push(framePath);
            frameNum++;
        }
    }

    return framePaths;
}

/**
 * Legacy card-frame renderer for backward compatibility.
 * Renders using ImageMagick text compositing (the old approach).
 */
export function writeCardFrameLegacy(title, bodyLines, outPath, theme) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-'));
    const W = theme.width || 1280;
    const H = theme.height || 720;
    const mc = magickCmd();

    const margin = theme.spacing?.margin ?? 64;
    const padTop = theme.spacing?.padTop ?? 42;
    const gapTitleBody = theme.spacing?.gapTitleBody ?? 40;
    const padBottom = theme.spacing?.padBottom ?? 48;

    const maxCardH = H - margin * 2;
    const cardW = Math.round(W * 0.78);
    const bodyW = cardW - 140;

    let titlePt = theme.typography?.titlePt ?? 64;
    let bodyPt = theme.typography?.bodyPt ?? 34;
    const cardRadius = theme.card?.radius ?? 36;
    const cardGlass = theme.card?.glass ?? 'rgba(255,255,255,0.06)';
    const cardStroke = theme.card?.stroke ?? '#7aa2f744';

    const titleText = String(title);
    const bodyText = Array.isArray(bodyLines) ? bodyLines.join('\n') : String(bodyLines);

    try {
        function renderTextAndMeasure(ptTitle, ptBody) {
            const titlePng = path.join(tmp, 'title.png');
            const bodyPng = path.join(tmp, 'body.png');
            run([mc, '-background', 'none', '-fill', q(theme.accent), '-font', q(theme.sans),
                '-pointsize', String(ptTitle), '-size', `${bodyW}x`, q('caption:' + titleText), q(titlePng)].join(' '));
            run([mc, '-background', 'none', '-fill', q(theme.fg), '-font', q(theme.sans),
                '-pointsize', String(ptBody), '-size', `${bodyW}x`, q('caption:' + bodyText), q(bodyPng)].join(' '));
            const titleH = Number(run(`${magickIdentify()} -format "%h" ${q(titlePng)}`));
            const bodyH = Number(run(`${magickIdentify()} -format "%h" ${q(bodyPng)}`));
            return { titlePng, bodyPng, titleH, bodyH };
        }

        let { titlePng, bodyPng, titleH, bodyH } = renderTextAndMeasure(titlePt, bodyPt);
        const need = () => padTop + titleH + gapTitleBody + bodyH + padBottom;
        let cardH = Math.min(maxCardH, Math.max(Math.round(H * 0.40), need()));
        let attempts = 0;
        while (need() > maxCardH && attempts < 12) {
            bodyPt = Math.max(20, bodyPt - 2);
            titlePt = Math.max(36, Math.round(titlePt * 0.96));
            ({ titlePng, bodyPng, titleH, bodyH } = renderTextAndMeasure(titlePt, bodyPt));
            cardH = Math.min(maxCardH, Math.max(Math.round(H * 0.40), need()));
            attempts++;
        }

        const base = path.join(tmp, 'base.png');
        run([mc, '-size', `${W}x${H}`, `xc:${theme.bg}`, q(base)].join(' '));
        const card = path.join(tmp, 'card.png');
        const draw1 = `roundrectangle 0,0 ${cardW - 1},${cardH - 1} ${cardRadius},${cardRadius}`;
        const draw2 = `roundrectangle 1,1 ${cardW - 2},${cardH - 2} ${cardRadius},${cardRadius}`;
        run([mc, '-size', `${cardW}x${cardH}`, 'xc:none', '-fill', q(cardGlass),
            '-draw', q(draw1), '-stroke', q(cardStroke), '-strokewidth', '2', '-draw', q(draw2), q(card)].join(' '));

        const cardTop = Math.floor((H - cardH) / 2);
        const titleY = cardTop + padTop;
        const bodyY = titleY + titleH + gapTitleBody;

        const s1 = path.join(tmp, 's1.png');
        run([mc, q(base), q(card), '-gravity', 'center', '-composite', q(s1)].join(' '));
        const s2 = path.join(tmp, 's2.png');
        run([mc, q(s1), q(titlePng), '-gravity', 'north', '-geometry', `+0+${titleY}`, '-composite', q(s2)].join(' '));
        run([mc, q(s2), q(bodyPng), '-gravity', 'north', '-geometry', `+0+${bodyY}`, '-composite', q(outPath)].join(' '));
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}
