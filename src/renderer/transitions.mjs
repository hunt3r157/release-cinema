// Release Cinema — ffmpeg transition engine
// Builds xfade filter chains for smooth transitions between scene videos.
import fs from 'node:fs';
import { run } from '../analyzer/git.mjs';

function q(s) { return '"' + String(s).replace(/([\"\\\\$`])/g, '\\$1') + '"'; }

/**
 * Available ffmpeg xfade transitions.
 */
export const TRANSITIONS = [
    'fade', 'wipeleft', 'wiperight', 'wipeup', 'wipedown',
    'slideleft', 'slideright', 'circlecrop', 'dissolve',
    'pixelize', 'radial', 'hblur', 'smoothleft', 'smoothright',
];

/**
 * Create a per-scene MP4 video from a single PNG frame, held for a given duration.
 */
export function frameToVideo(framePath, outPath, duration = 3, fps = 30) {
    run(`ffmpeg -y -loop 1 -i ${q(framePath)} -c:v libx264 -t ${duration} -r ${fps} -pix_fmt yuv420p -vf "pad=ceil(iw/2)*2:ceil(ih/2)*2" ${q(outPath)}`);
    return outPath;
}

/**
 * Concatenate two videos with an xfade transition.
 */
export function xfadeTwo(videoA, videoB, outPath, transition = 'fade', transitionDuration = 0.5, offsetFromEnd = null) {
    const durStr = run(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 ${q(videoA)}`);
    const durA = parseFloat(durStr) || 3;
    const offset = offsetFromEnd !== null ? offsetFromEnd : Math.max(0, durA - transitionDuration);

    run(`ffmpeg -y -i ${q(videoA)} -i ${q(videoB)} -filter_complex "xfade=transition=${transition}:duration=${transitionDuration}:offset=${offset},format=yuv420p" -c:v libx264 -preset fast ${q(outPath)}`);
    return outPath;
}

/**
 * Chain-apply xfade transitions across an array of per-scene videos.
 */
export function chainTransitions(sceneVideos, outPath, transition = 'fade', transitionDuration = 0.5) {
    if (sceneVideos.length === 0) throw new Error('No scene videos to chain');
    if (sceneVideos.length === 1) {
        fs.copyFileSync(sceneVideos[0], outPath);
        return outPath;
    }

    let current = sceneVideos[0];
    for (let i = 1; i < sceneVideos.length; i++) {
        const isLast = i === sceneVideos.length - 1;
        const tmpOut = isLast ? outPath : outPath.replace(/\.mp4$/, `_chain_${i}.mp4`);
        xfadeTwo(current, sceneVideos[i], tmpOut, transition, transitionDuration);
        if (i > 1 && current !== sceneVideos[0]) {
            try { fs.unlinkSync(current); } catch { }
        }
        current = tmpOut;
    }

    return outPath;
}
