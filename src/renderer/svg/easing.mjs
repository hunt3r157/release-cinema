// Release Cinema — easing functions for frame-by-frame animation
// Used to compute interpolated values across N frames for smooth motion.

/**
 * Cubic bezier easing (approximated).
 * t is 0..1 progress through the animation.
 */

/** Ease-out cubic: fast start, smooth stop. */
export function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

/** Ease-in-out cubic: smooth start and stop. */
export function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Ease-out back: slight overshoot. */
export function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Linear interpolation. */
export function lerp(from, to, t) {
    return from + (to - from) * t;
}

/**
 * Generate an array of N interpolated values from 0 → target
 * using the given easing function.
 */
export function interpolateFrames(target, frameCount, easeFn = easeOutCubic) {
    const frames = [];
    for (let i = 0; i < frameCount; i++) {
        const t = i / Math.max(1, frameCount - 1);
        frames.push(target * easeFn(t));
    }
    return frames;
}

/**
 * Generate staggered entrance delays for N items.
 * Each item starts its animation `stagger` fraction later.
 * Returns an array of progress values (0..1) for each item at the given frame.
 */
export function staggeredProgress(itemCount, frame, totalFrames, stagger = 0.1) {
    const results = [];
    for (let i = 0; i < itemCount; i++) {
        const delay = i * stagger;
        const adjustedT = Math.max(0, Math.min(1, (frame / Math.max(1, totalFrames - 1) - delay) / (1 - delay)));
        results.push(easeOutCubic(adjustedT));
    }
    return results;
}
