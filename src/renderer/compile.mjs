// Release Cinema — final compilation (GIF/MP4 output)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import cp from 'node:child_process';
import { run } from '../analyzer/git.mjs';
import { frameToVideo, xfadeTwo, TRANSITIONS } from './transitions.mjs';

function q(s) { return '"' + String(s).replace(/([\"\\\\$`])/g, '\\$1') + '"'; }

let _mc = null;
function mc() {
    if (_mc !== null) return _mc;
    try { cp.execSync('magick --version', { stdio: 'pipe' }); _mc = 'magick'; }
    catch { _mc = 'convert'; }
    return _mc;
}

/**
 * Compile scene frames into final GIF and MP4 with transitions.
 *
 * @param {string[]} framePaths - ordered array of scene PNG frame paths
 * @param {string} outDir - directory for final outputs
 * @param {object} opts - { slideSeconds, fps, transition, transitionDuration, outBase }
 * @returns {{ gif: string, mp4: string }}
 */
export function compile(framePaths, outDir, opts = {}) {
    const slideSeconds = opts.slideSeconds || 3;
    const fps = opts.fps || 30;
    const transition = opts.transition || 'fade';
    const transitionDuration = opts.transitionDuration || 0.5;
    const outBase = opts.outBase || 'trailer';

    const gif = path.join(outDir, `${outBase}.gif`);
    const mp4 = path.join(outDir, `${outBase}.mp4`);

    if (transition === 'none' || framePaths.length <= 1) {
        // Legacy mode: simple concat without transitions
        compileLegacy(framePaths, outDir, { slideSeconds, fps, outBase });
        return { gif, mp4 };
    }

    // Create per-scene held-frame videos in a temp dir
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-compile-'));
    try {
        const sceneVideos = framePaths.map((fp, i) => {
            const vid = path.join(tmp, `scene_${String(i).padStart(4, '0')}.mp4`);
            frameToVideo(fp, vid, slideSeconds, fps);
            return vid;
        });

        // Chain xfade transitions
        if (sceneVideos.length === 1) {
            fs.copyFileSync(sceneVideos[0], mp4);
        } else {
            let current = sceneVideos[0];
            for (let i = 1; i < sceneVideos.length; i++) {
                const isLast = i === sceneVideos.length - 1;
                const tmpOut = isLast ? mp4 : path.join(tmp, `chain_${i}.mp4`);
                xfadeTwo(current, sceneVideos[i], tmpOut, transition, transitionDuration);
                current = tmpOut;
            }
        }

        // Generate GIF from the final MP4
        run(`ffmpeg -y -i ${q(mp4)} -vf "fps=12,scale=640:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse" ${q(gif)}`);

    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }

    return { gif, mp4 };
}

/**
 * Legacy compilation: simple slideshow (no transitions).
 * Used when --transition none or for backward compat.
 */
export function compileLegacy(framePaths, outDir, opts = {}) {
    const slideSeconds = opts.slideSeconds || 3;
    const fps = opts.fps || 30;
    const outBase = opts.outBase || 'trailer';

    const gif = path.join(outDir, `${outBase}.gif`);
    const mp4 = path.join(outDir, `${outBase}.mp4`);

    // For GIF: use ImageMagick (magick for IMv7)
    const gifDelay = Math.max(1, Math.round(slideSeconds * 100));
    const frameGlob = framePaths.length > 0 ? framePaths.map(f => q(f)).join(' ') : `'${outDir}/frame_*.png'`;
    run(`${mc()} -delay ${gifDelay} -loop 0 ${frameGlob} ${q(gif)}`);

    // For MP4: use ffmpeg
    const inRate = Number.isInteger(slideSeconds) ? `1/${slideSeconds}` : (1 / slideSeconds).toFixed(6);
    // Build a concat file for explicit frame ordering
    const concatFile = path.join(outDir, '_concat.txt');
    const concatContent = framePaths.map(f => `file '${path.resolve(f)}'\nduration ${slideSeconds}`).join('\n');
    fs.writeFileSync(concatFile, concatContent);
    run(`ffmpeg -y -f concat -safe 0 -i ${q(concatFile)} -vf "fps=${fps},pad=ceil(iw/2)*2:ceil(ih/2)*2" -r ${fps} -pix_fmt yuv420p ${q(mp4)}`);
    try { fs.unlinkSync(concatFile); } catch { }

    return { gif, mp4 };
}
