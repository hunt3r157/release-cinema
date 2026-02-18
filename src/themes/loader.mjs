// Release Cinema — theme loader
// Reads, merges, and applies themes + presets. Zero deps.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULT_THEME = {
    bg: '#0b0f14',
    fg: '#e5e9f0',
    accent: '#7aa2f7',
    mono: 'DejaVu-Sans-Mono',
    sans: 'DejaVu-Sans',
    width: 1280,
    height: 720,
    card: { radius: 36, glass: 'rgba(255,255,255,0.06)', stroke: '#7aa2f744' },
    spacing: { margin: 64, padTop: 42, gapTitleBody: 40, padBottom: 48 },
    typography: { titlePt: 64, bodyPt: 34 },
};

const PRESETS = {
    twitter: { w: 1280, h: 720, scale: 1.00 },
    linkedin: { w: 1200, h: 720, scale: 0.94 },
    instagram: { w: 1080, h: 1080, scale: 0.90 },
    shorts: { w: 1080, h: 1920, scale: 0.90 },
};

function setPath(obj, pathStr, val) {
    const parts = String(pathStr).split('.');
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        const k = parts[i];
        if (typeof o[k] !== 'object' || o[k] === null) o[k] = {};
        o = o[k];
    }
    o[parts[parts.length - 1]] = val;
}

function tryJson(v) { try { return JSON.parse(v); } catch { return v; } }
function coerceArray(v) { return v === undefined ? [] : Array.isArray(v) ? v : [v]; }

/**
 * Load and merge a theme from flags.
 * Supports: --theme <name|path>, --set key=val, --preset <name>
 */
export function loadTheme(flags) {
    let theme = JSON.parse(JSON.stringify(DEFAULT_THEME));

    // Load theme file
    if (flags.theme) {
        let t = String(flags.theme);
        let themePath = t;
        if (!fs.existsSync(themePath)) {
            const candidate = path.join(__dirname, '../themes', t.endsWith('.json') ? t : (t + '.json'));
            if (fs.existsSync(candidate)) themePath = candidate;
        }
        if (fs.existsSync(themePath)) {
            const override = JSON.parse(fs.readFileSync(themePath, 'utf8'));
            theme = { ...theme, ...override };
            if (override.card) theme.card = { ...theme.card, ...override.card };
            if (override.spacing) theme.spacing = { ...theme.spacing, ...override.spacing };
            if (override.typography) theme.typography = { ...theme.typography, ...override.typography };
        }
    }

    // Apply --set overrides
    for (const kv of coerceArray(flags.set)) {
        const [k, raw = ''] = String(kv).split('=');
        setPath(theme, k, tryJson(raw));
    }

    // Apply social preset
    if (flags.preset) {
        theme = applyPreset(theme, String(flags.preset));
    }

    return theme;
}

function applyPreset(t, name) {
    const p = PRESETS[name];
    if (!p) return t;
    const out = JSON.parse(JSON.stringify(t));
    out.width = p.w;
    out.height = p.h;
    const s = p.scale ?? 1;
    const scale = (n) => Math.max(1, Math.round(Number(n) * s));
    out.spacing = out.spacing || {};
    out.spacing.margin = scale(out.spacing.margin ?? 64);
    out.spacing.padTop = scale(out.spacing.padTop ?? 42);
    out.spacing.gapTitleBody = scale(out.spacing.gapTitleBody ?? 40);
    out.spacing.padBottom = scale(out.spacing.padBottom ?? 48);
    out.typography = out.typography || {};
    out.typography.titlePt = scale(out.typography.titlePt ?? 64);
    out.typography.bodyPt = scale(out.typography.bodyPt ?? 34);
    out.card = out.card || {};
    out.card.radius = scale(out.card.radius ?? 36);
    return out;
}
