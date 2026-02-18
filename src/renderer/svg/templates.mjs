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

// SVG path icons (24×24 viewBox) for each conventional-commit type
const ICONS = {
      feat: { // sparkle / star
            path: 'M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z',
            color: '#c3e88d',
      },
      fix: { // wrench
            path: 'M14.7 6.3a1 1 0 000 1.4l1.6 1.6-5.1 5.1-1.6-1.6a1 1 0 00-1.4 0l-3.5 3.5a2 2 0 000 2.8l1.1 1.1a2 2 0 002.8 0l3.5-3.5a1 1 0 000-1.4l-1.6-1.6 5.1-5.1 1.6 1.6a1 1 0 001.4 0l2.1-2.1a1 1 0 000-1.4L18 4.1a3 3 0 00-4.2 0z',
            color: '#f7768e',
      },
      refactor: { // circular arrows
            path: 'M4 12a8 8 0 0114.9-4H15a1 1 0 100 2h6V4a1 1 0 10-2 0v2.3A10 10 0 002 12a1 1 0 102 0zm16 0a8 8 0 01-14.9 4H9a1 1 0 100-2H3v6a1 1 0 102 0v-2.3A10 10 0 0022 12a1 1 0 10-2 0z',
            color: '#82aaff',
      },
      perf: { // lightning bolt
            path: 'M13 2L4 14h7l-2 8 9-12h-7z',
            color: '#ffc777',
      },
      docs: { // document
            path: 'M6 2a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6H6zm7 1.5L18.5 9H14a1 1 0 01-1-1V3.5zM8 13h8v2H8v-2zm0 4h5v2H8v-2z',
            color: '#89ddff',
      },
      test: { // flask / beaker
            path: 'M9 2v7.2L4.5 18A2 2 0 006.3 21h11.4a2 2 0 001.8-3L15 9.2V2h1a1 1 0 100-2H8a1 1 0 100 2h1zm2 0h2v7.8l4.2 8.2H6.8L11 9.8V2z',
            color: '#bb9af7',
      },
      ci: { // gear
            path: 'M12 8a4 4 0 100 8 4 4 0 000-8zm-1.7-4.4l-.5 2a7 7 0 00-2 1.2l-1.9-.7-1.7 3 1.4 1.3a7 7 0 000 2.4l-1.4 1.3 1.7 3 1.9-.7a7 7 0 002 1.2l.5 2h3.4l.5-2a7 7 0 002-1.2l1.9.7 1.7-3-1.4-1.3a7 7 0 000-2.4l1.4-1.3-1.7-3-1.9.7a7 7 0 00-2-1.2l-.5-2z',
            color: '#ff966c',
      },
      style: { // paintbrush
            path: 'M20.7 3.3a2.4 2.4 0 00-3.4 0L9 11.6a5 5 0 00-1.5 2.8l-.5 2.6a1 1 0 001.2 1.2l2.6-.5a5 5 0 002.8-1.5l8.3-8.3a2.4 2.4 0 000-3.4z',
            color: '#c099ff',
      },
      chore: { // broom
            path: 'M15.5 2.1a1 1 0 011.4 0l5 5a1 1 0 010 1.4l-7 7-1.5 5.5a1 1 0 01-1.7.4L5 14.7a1 1 0 01.4-1.7l5.5-1.5 7-7z M3 21h8',
            color: '#7dcfff',
      },
      other: { // package / cube
            path: 'M12 2L3 7v10l9 5 9-5V7l-9-5zm0 2.2L18.5 7.5 12 11 5.5 7.5 12 4.2zM5 9.2l6 3.3V19l-6-3.3V9.2zm14 0V15.7L13 19v-6.5l6-3.3z',
            color: '#a9b1d6',
      },
};

function getIcon(type) {
      return ICONS[type] || ICONS.other;
}

export function highlightsScene(scene, theme, opts = {}) {
      const W = opts.width || theme.width || 1280;
      const H = opts.height || theme.height || 720;
      const narration = scene.narration || '';
      const groups = scene.data?.groups || [];

      // Parse narration to extract per-type commit summaries
      const narrationLines = narration.split('\n').filter(Boolean);
      // Skip the first line ("Here are the highlights:") and parse the rest
      const commitsByType = {};
      for (const line of narrationLines) {
            for (const g of groups) {
                  if (line.includes(g.label + ':')) {
                        commitsByType[g.type] = line.split(':').slice(1).join(':').trim();
                  }
            }
      }

      const cardCount = Math.min(groups.length, 4);
      const cardSpacing = 20;
      const totalCardW = W - 180;
      const cardW = (totalCardW - cardSpacing * (cardCount - 1)) / cardCount;
      const cardH = 320;
      const startX = (W - totalCardW) / 2;
      const cardY = H * 0.22;

      const cards = groups.slice(0, cardCount).map((g, i) => {
            const icon = getIcon(g.type);
            const cx = startX + i * (cardW + cardSpacing);
            const iconSize = 36;
            const iconX = cx + 28;
            const iconY = cardY + 28;

            // Commits text: wrap items into lines
            const commitText = commitsByType[g.type] || '';
            const items = commitText.split(', ').filter(Boolean).slice(0, 3);

            const itemsSvg = items.map((item, j) => {
                  const truncated = item.length > 32 ? item.slice(0, 30) + '…' : item;
                  return `<text x="${cx + 28}" y="${iconY + iconSize + 74 + j * 26}"
                        fill="${theme.fg}" font-family="${theme.sans}" font-size="15px"
                        opacity="0.7">• ${esc(truncated)}</text>`;
            }).join('\n');

            return `
      <!-- Card ${i}: ${g.label} -->
      <defs>
        <filter id="cardShadow${i}" x="-8%" y="-5%" width="116%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="#000" flood-opacity="0.35"/>
        </filter>
      </defs>

      <!-- Card body -->
      <rect x="${cx}" y="${cardY}" width="${cardW}" height="${cardH}" rx="18"
            fill="${theme.card?.glass || 'rgba(255,255,255,0.06)'}"
            stroke="${icon.color}22" stroke-width="1"
            filter="url(#cardShadow${i})"/>

      <!-- Accent strip at top of card -->
      <rect x="${cx}" y="${cardY}" width="${cardW}" height="4" rx="2"
            fill="${icon.color}" opacity="0.6"/>

      <!-- Icon -->
      <svg x="${iconX}" y="${iconY}" width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24">
        <path d="${icon.path}" fill="${icon.color}" opacity="0.9"/>
      </svg>

      <!-- Label -->
      <text x="${iconX + iconSize + 12}" y="${iconY + iconSize / 2 + 6}"
            fill="${theme.fg}" font-family="${theme.sans}" font-size="20px"
            font-weight="bold">${esc(g.label)}</text>

      <!-- Count badge -->
      <rect x="${cx + cardW - 56}" y="${iconY + 4}" width="36" height="26" rx="13"
            fill="${icon.color}" opacity="0.18"/>
      <text x="${cx + cardW - 38}" y="${iconY + 22}" text-anchor="middle"
            fill="${icon.color}" font-family="${theme.sans}" font-size="14px"
            font-weight="bold">${g.count}</text>

      <!-- Divider -->
      <rect x="${cx + 24}" y="${iconY + iconSize + 20}" width="${cardW - 48}" height="1"
            fill="${theme.fg}" opacity="0.1"/>

      <!-- Commit items -->
      ${itemsSvg}
    `;
      }).join('\n');

      return svgWrap(W, H, `
    ${bgGradient('hlBg', theme)}
    <defs>${glowFilter('hlGlow', theme.accent)}</defs>

    <text x="${W / 2}" y="${H * 0.12}" text-anchor="middle" fill="${theme.accent}"
          font-family="${theme.sans}" font-size="18px" font-weight="bold" letter-spacing="4">HIGHLIGHTS</text>
    ${accentLine(W / 2 - 50, H * 0.14, 100, theme)}

    ${cards}

    <!-- Narration bar at bottom -->
    <rect x="0" y="${H - 80}" width="${W}" height="80" fill="${theme.bg}" opacity="0.6"/>
    <text x="${W / 2}" y="${H - 35}" text-anchor="middle" fill="${theme.fg}"
          font-family="${theme.sans}" font-size="19px" opacity="0.75">${esc(narrationLines[0] || narration.slice(0, 80))}</text>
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
