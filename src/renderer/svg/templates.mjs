// Release Cinema — SVG scene templates
// Each function returns an SVG string for a specific scene type.
import { barChart, heatmapGrid, counterDigit, sparkline } from './charts.mjs';

function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function svgWrap(w, h, body) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n${body}\n</svg>`;
}

// ---- Gradient / glow helpers ----

function bgGradient(id, theme) {
    // Radial gradient from slightly lighter center to bg edge
    return `<defs>
    <radialGradient id="${id}" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="${lighten(theme.bg, 0.12)}"/>
      <stop offset="100%" stop-color="${theme.bg}"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#${id})"/>`;
}

function glowFilter(id, color) {
    return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur"/>
    <feFlood flood-color="${color}" flood-opacity="0.35" result="color"/>
    <feComposite in="color" in2="blur" operator="in" result="glow"/>
    <feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}

function accentLine(x, y, w, theme) {
    return `<rect x="${x}" y="${y}" width="${w}" height="3" rx="1.5" fill="${theme.accent}" opacity="0.6"/>`;
}

// ---- Scene: Title ----

export function titleScene(scene, theme, opts = {}) {
    const W = opts.width || theme.width || 1280;
    const H = opts.height || theme.height || 720;
    const { version, from, to, date } = scene.data || {};
    const narration = scene.narration || '';

    return svgWrap(W, H, `
    ${bgGradient('titleBg', theme)}
    <defs>${glowFilter('titleGlow', theme.accent)}</defs>

    <!-- Version badge -->
    <rect x="${W / 2 - 80}" y="${H * 0.22}" width="160" height="36" rx="18"
          fill="${theme.accent}" opacity="0.15"/>
    <text x="${W / 2}" y="${H * 0.22 + 25}" text-anchor="middle" fill="${theme.accent}"
          font-family="${theme.sans}" font-size="18px" font-weight="bold">${esc(version || '')}</text>

    <!-- Main title -->
    <text x="${W / 2}" y="${H * 0.42}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="62px" font-weight="bold"
          filter="url(#titleGlow)">RELEASE CINEMA</text>

    ${accentLine(W / 2 - 140, H * 0.47, 280, theme)}

    <!-- Narration -->
    <text x="${W / 2}" y="${H * 0.58}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="24px" opacity="0.85">${esc(narration)}</text>

    <!-- Date range -->
    <text x="${W / 2}" y="${H * 0.78}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.mono}" font-size="16px" opacity="0.45">${esc(from || '')} → ${esc(to || '')}  •  ${esc(date || '')}</text>
  `);
}

// ---- Scene: Stats ----

export function statsScene(scene, theme, opts = {}) {
    const W = opts.width || theme.width || 1280;
    const H = opts.height || theme.height || 720;
    const { commits = 0, files = 0, insertions = 0, deletions = 0 } = scene.data || {};
    const narration = scene.narration || '';
    const progress = opts.progress ?? 1;

    const metrics = [
        { label: 'COMMITS', value: counterDigit(commits, progress), color: theme.accent },
        { label: 'FILES CHANGED', value: counterDigit(files, progress), color: theme.accent },
        { label: 'INSERTIONS', value: '+' + counterDigit(insertions, progress).toLocaleString(), color: '#9ece6a' },
        { label: 'DELETIONS', value: '-' + counterDigit(deletions, progress).toLocaleString(), color: '#f7768e' },
    ];

    const cardW = 220;
    const totalW = metrics.length * cardW + (metrics.length - 1) * 24;
    const startX = (W - totalW) / 2;

    const cards = metrics.map((m, i) => {
        const cx = startX + i * (cardW + 24);
        const cy = H * 0.32;
        return `
      <rect x="${cx}" y="${cy}" width="${cardW}" height="140" rx="16"
            fill="${theme.card?.glass || 'rgba(255,255,255,0.06)'}"
            stroke="${theme.card?.stroke || '#7aa2f744'}" stroke-width="1"/>
      <text x="${cx + cardW / 2}" y="${cy + 70}" text-anchor="middle" fill="${m.color}"
            font-family="${theme.sans}" font-size="42px" font-weight="bold">${m.value}</text>
      <text x="${cx + cardW / 2}" y="${cy + 105}" text-anchor="middle" fill="${theme.fg}"
            font-family="${theme.sans}" font-size="14px" opacity="0.55" letter-spacing="2">${m.label}</text>`;
    }).join('\n');

    return svgWrap(W, H, `
    ${bgGradient('statsBg', theme)}

    <text x="${W / 2}" y="${H * 0.15}" text-anchor="middle" fill="${theme.accent}"
          font-family="${theme.sans}" font-size="18px" font-weight="bold" letter-spacing="4">BY THE NUMBERS</text>
    ${accentLine(W / 2 - 60, H * 0.17, 120, theme)}

    ${cards}

    <!-- Narration -->
    <text x="${W / 2}" y="${H * 0.82}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="22px" opacity="0.8">${esc(narration)}</text>
  `);
}

// ---- Scene: Highlights ----

export function highlightsScene(scene, theme, opts = {}) {
    const W = opts.width || theme.width || 1280;
    const H = opts.height || theme.height || 720;
    const narration = scene.narration || '';
    const groups = scene.data?.groups || [];

    const lineHeight = 38;
    const startY = H * 0.25;
    let lines = [];

    for (const g of groups) {
        lines.push({ text: `${g.emoji} ${g.label}  (${g.count})`, isHeader: true });
    }

    // If narration has newlines, split into items
    const narrationLines = narration.split('\n').filter(Boolean);
    for (const nl of narrationLines) {
        lines.push({ text: nl, isHeader: false });
    }

    const items = lines.slice(0, 12).map((line, i) => {
        const y = startY + i * lineHeight;
        const size = line.isHeader ? '22px' : '20px';
        const weight = line.isHeader ? 'bold' : 'normal';
        const fill = line.isHeader ? theme.accent : theme.fg;
        const opacity = line.isHeader ? '1' : '0.8';
        return `<text x="${W * 0.15}" y="${y}" fill="${fill}" font-family="${theme.sans}"
                  font-size="${size}" font-weight="${weight}" opacity="${opacity}">${esc(line.text)}</text>`;
    }).join('\n');

    return svgWrap(W, H, `
    ${bgGradient('hlBg', theme)}

    <text x="${W / 2}" y="${H * 0.12}" text-anchor="middle" fill="${theme.accent}"
          font-family="${theme.sans}" font-size="18px" font-weight="bold" letter-spacing="4">HIGHLIGHTS</text>
    ${accentLine(W / 2 - 50, H * 0.14, 100, theme)}

    ${items}
  `);
}

// ---- Scene: Heatmap ----

export function heatmapScene(scene, theme, opts = {}) {
    const W = opts.width || theme.width || 1280;
    const H = opts.height || theme.height || 720;
    const narration = scene.narration || '';
    const topDirs = scene.data?.topDirs || [];
    const progress = opts.progress ?? 1;

    const grid = heatmapGrid(topDirs, {
        x: W * 0.12, y: H * 0.22, width: W * 0.76, height: H * 0.45,
        baseColor: lighten(theme.bg, 0.08), maxColor: theme.accent,
        labelColor: theme.fg, font: theme.sans
    }, progress);

    return svgWrap(W, H, `
    ${bgGradient('hmBg', theme)}

    <text x="${W / 2}" y="${H * 0.12}" text-anchor="middle" fill="${theme.accent}"
          font-family="${theme.sans}" font-size="18px" font-weight="bold" letter-spacing="4">CHANGED AREAS</text>
    ${accentLine(W / 2 - 60, H * 0.14, 120, theme)}

    ${grid}

    <text x="${W / 2}" y="${H * 0.82}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="22px" opacity="0.8">${esc(narration)}</text>
  `);
}

// ---- Scene: Contributors ----

export function contributorsScene(scene, theme, opts = {}) {
    const W = opts.width || theme.width || 1280;
    const H = opts.height || theme.height || 720;
    const narration = scene.narration || '';
    const contributors = scene.data?.contributors || [];
    const newContributors = scene.data?.newContributors || [];
    const newEmails = new Set(newContributors.map(c => (c.email || '').toLowerCase()));

    const circleR = 32;
    const gap = 90;
    const maxShow = Math.min(contributors.length, 8);
    const totalW = maxShow * gap;
    const startX = (W - totalW) / 2 + circleR;

    const items = contributors.slice(0, maxShow).map((c, i) => {
        const cx = startX + i * gap;
        const cy = H * 0.38;
        const initials = (c.author || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const isNew = c.email && newEmails.has(c.email.toLowerCase());
        const borderColor = isNew ? '#f7c948' : theme.accent;

        return `
      <circle cx="${cx}" cy="${cy}" r="${circleR}" fill="${lighten(theme.bg, 0.15)}"
              stroke="${borderColor}" stroke-width="${isNew ? 3 : 1.5}"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="${theme.fg}"
            font-family="${theme.sans}" font-size="16px" font-weight="bold">${esc(initials)}</text>
      <text x="${cx}" y="${cy + circleR + 20}" text-anchor="middle" fill="${theme.fg}"
            font-family="${theme.sans}" font-size="13px" opacity="0.75">${esc(c.author.split(' ')[0])}</text>
      <text x="${cx}" y="${cy + circleR + 36}" text-anchor="middle" fill="${theme.fg}"
            font-family="${theme.mono}" font-size="11px" opacity="0.45">${c.count} commit${c.count !== 1 ? 's' : ''}</text>
      ${isNew ? `<text x="${cx}" y="${cy - circleR - 8}" text-anchor="middle" font-size="16px">✨</text>` : ''}`;
    }).join('\n');

    return svgWrap(W, H, `
    ${bgGradient('contBg', theme)}

    <text x="${W / 2}" y="${H * 0.12}" text-anchor="middle" fill="${theme.accent}"
          font-family="${theme.sans}" font-size="18px" font-weight="bold" letter-spacing="4">CONTRIBUTORS</text>
    ${accentLine(W / 2 - 60, H * 0.14, 120, theme)}

    ${items}

    <text x="${W / 2}" y="${H * 0.82}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="22px" opacity="0.8">${esc(narration)}</text>
  `);
}

// ---- Scene: Closing ----

export function closingScene(scene, theme, opts = {}) {
    const W = opts.width || theme.width || 1280;
    const H = opts.height || theme.height || 720;
    const narration = scene.narration || '';

    return svgWrap(W, H, `
    ${bgGradient('closeBg', theme)}
    <defs>${glowFilter('closeGlow', theme.accent)}</defs>

    <text x="${W / 2}" y="${H * 0.40}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="48px" font-weight="bold"
          filter="url(#closeGlow)">${esc(narration)}</text>

    ${accentLine(W / 2 - 100, H * 0.46, 200, theme)}

    <text x="${W / 2}" y="${H * 0.62}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="18px" opacity="0.4">Made with Release Cinema</text>
    <text x="${W / 2}" y="${H * 0.67}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.mono}" font-size="14px" opacity="0.3">${new Date().toISOString().slice(0, 10)}</text>
  `);
}

// ---- Registry (scene name → function) ----

export const SCENE_REGISTRY = {
    title: titleScene,
    stats: statsScene,
    highlights: highlightsScene,
    heatmap: heatmapScene,
    contributors: contributorsScene,
    closing: closingScene,
};

// ---- Color helpers ----

function lighten(hex, amount) {
    const h = hex.replace('#', '');
    const r = Math.min(255, parseInt(h.slice(0, 2), 16) + Math.round(255 * amount));
    const g = Math.min(255, parseInt(h.slice(2, 4), 16) + Math.round(255 * amount));
    const b = Math.min(255, parseInt(h.slice(4, 6), 16) + Math.round(255 * amount));
    return `rgb(${r},${g},${b})`;
}
