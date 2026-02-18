// Release Cinema — CLI argument parsing and help
export function parseFlags(argv) {
    const out = {};
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (!a.startsWith('--')) continue;

        const eq = a.indexOf('=');
        if (eq > 2) {
            const k = a.slice(2, eq);
            const v = a.slice(eq + 1);
            if (out[k] === undefined) out[k] = v;
            else out[k] = Array.isArray(out[k]) ? out[k].concat(v) : [out[k], v];
            continue;
        }

        const k = a.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith('--')) { out[k] = next; i++; }
        else { out[k] = true; }
    }
    return out;
}

export function coerceArray(v) {
    return v === undefined ? [] : Array.isArray(v) ? v : [v];
}

export function parseCommand(argv) {
    return (argv[0] && !argv[0].startsWith('--')) ? argv[0] : 'render';
}

export function usage() {
    console.log(`Release Cinema v1.0

Usage:
  release-cinema render --auto|--from <ref> --to <ref>
    [--out-dir assets] [--slide-seconds 3] [--fps 30]
    [--transition fade|wipe|dissolve|none] [--transition-duration 0.5]
    [--theme default|light|neon|mono|enterprise|path/to.json]
    [--set key=val ...]
    [--preset twitter|linkedin|instagram|shorts]
    [--narrator gemini|none] (default: auto-detect GEMINI_API_KEY)
    [--brand ./logo.png] [--brand-opacity 0.85]
    [--brand-gravity southeast] [--brand-geom +40+40]
    [--watermark "Your Org"] [--watermark-pt 22]

  release-cinema multi --repos <pathA,pathB[,...]> [--auto|--from <ref> --to <ref>]
    [--layout sequential] [--out-dir assets] [all render flags above]

  release-cinema analyze --auto|--from <ref> --to <ref>
    (prints JSON analysis, no rendering)

  release-cinema simulate [--out assets/cli_sim.gif]
    (animated terminal simulation GIF)

Environment Variables:
  GEMINI_API_KEY    Gemini API key for AI-narrated scripts (free tier).
                    If not set, uses smart template-driven narration.

Transitions (built-in ffmpeg xfade):
  fade, wipeleft, wiperight, wipeup, wipedown, slideleft, slideright,
  circlecrop, dissolve, pixelize, radial, smoothleft, smoothright
`);
}
