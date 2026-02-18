// Release Cinema — narrator cache
// Caches LLM results to avoid re-calling on subsequent renders.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const CACHE_DIR = '.release-cinema-cache';

function cacheKey(analysis) {
    const hash = createHash('sha256')
        .update(JSON.stringify(analysis.range))
        .update(JSON.stringify(analysis.stats))
        .digest('hex')
        .slice(0, 16);
    return `narration-${hash}.json`;
}

/** Read cached narration, or null if not found. */
export function readCache(analysis) {
    try {
        const file = path.join(CACHE_DIR, cacheKey(analysis));
        if (fs.existsSync(file)) {
            return JSON.parse(fs.readFileSync(file, 'utf8'));
        }
    } catch { }
    return null;
}

/** Write narration to cache. */
export function writeCache(analysis, scenes) {
    try {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
        const file = path.join(CACHE_DIR, cacheKey(analysis));
        fs.writeFileSync(file, JSON.stringify(scenes, null, 2));
    } catch { }
}
