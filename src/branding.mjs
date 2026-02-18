// Release Cinema — branding / watermark compositing
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import { run } from './analyzer/git.mjs';

function q(s) { return '"' + String(s).replace(/([\"\\\\$`])/g, '\\$1') + '"'; }

let _mc = null;
function mc() {
    if (_mc !== null) return _mc;
    try { cp.execSync('magick --version', { stdio: 'pipe' }); _mc = 'magick'; }
    catch { _mc = 'convert'; }
    return _mc;
}

/**
 * Apply branding (logo + watermark text) onto a rendered PNG frame.
 * Mutates the file in-place.
 */
export function applyBranding(outPath, brand, watermark, theme) {
    if ((!brand || !brand.logo) && (!watermark || !watermark.text)) return;

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rc-'));
    try {
        let base = outPath;

        if (brand && brand.logo && fs.existsSync(brand.logo)) {
            const brandPng = path.join(tmp, 'brand.png');
            run([mc(), q(brand.logo), '-alpha', 'on', '-resize', `${brand.maxWidth || 160}x`,
                '-channel', 'A', '-evaluate', 'set', `${Math.round((brand.opacity || 0.85) * 100)}%`,
            q(brandPng)].join(' '));
            const o = path.join(tmp, 'o1.png');
            run([mc(), q(base), q(brandPng), '-gravity', brand.gravity || 'southeast',
                '-geometry', brand.geom || '+40+40', '-composite', q(o)].join(' '));
            fs.copyFileSync(o, outPath);
            base = outPath;
        }

        if (watermark && watermark.text) {
            const wm = path.join(tmp, 'wm.png');
            run([mc(), '-background', 'none', '-fill', q(watermark.fill || theme.fg),
                '-font', q(theme.sans), '-pointsize', String(watermark.pt || 22),
            q('caption:' + watermark.text), q(wm)].join(' '));
            const o2 = path.join(tmp, 'o2.png');
            run([mc(), q(base), q(wm), '-gravity', watermark.gravity || 'southeast',
                '-geometry', watermark.geom || '+40+40', '-composite', q(o2)].join(' '));
            fs.copyFileSync(o2, outPath);
        }
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}

/** Parse branding flags from CLI flags object. */
export function parseBrandFlags(flags) {
    return {
        brand: {
            logo: flags.brand ? String(flags.brand) : null,
            gravity: String(flags['brand-gravity'] ?? 'southeast'),
            geom: String(flags['brand-geom'] ?? '+40+40'),
            opacity: Math.max(0, Math.min(1, Number(flags['brand-opacity'] ?? 0.85))),
            maxWidth: Number(flags['brand-maxw'] ?? 160),
        },
        watermark: {
            text: flags.watermark ? String(flags.watermark) : null,
            gravity: String(flags['watermark-gravity'] ?? 'southeast'),
            geom: String(flags['watermark-geom'] ?? '+40+40'),
            pt: Number(flags['watermark-pt'] ?? 22),
            fill: String(flags['watermark-fill'] ?? '#e5e9f0'),
        },
    };
}
