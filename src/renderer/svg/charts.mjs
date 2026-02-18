// Release Cinema — SVG chart components
// Pure SVG string generators for data visualization.

/**
 * Horizontal bar chart.
 * @param {Array<{label: string, value: number}>} items
 * @param {object} opts - { x, y, width, height, barHeight, gap, accentColor, labelColor, font }
 * @param {number} progress - 0..1 for animation (bar fill width)
 */
export function barChart(items, opts, progress = 1) {
    const { x = 0, y = 0, width = 600, barHeight = 28, gap = 12,
        accentColor = '#7aa2f7', labelColor = '#e5e9f0', font = 'DejaVu Sans' } = opts;
    if (!items.length) return '';

    const maxVal = Math.max(...items.map(i => i.value));
    const barArea = width * 0.6;
    const labelArea = width * 0.35;

    return items.map((item, i) => {
        const bx = x + labelArea + 16;
        const by = y + i * (barHeight + gap);
        const barW = Math.round((item.value / maxVal) * barArea * progress);
        const radius = Math.min(6, barHeight / 2);

        return `
      <text x="${x}" y="${by + barHeight * 0.72}" fill="${labelColor}" font-family="${font}"
            font-size="${Math.round(barHeight * 0.55)}px" opacity="0.9">${escSvg(item.label)}</text>
      <rect x="${bx}" y="${by + 2}" width="${Math.max(0, barW)}" height="${barHeight - 4}"
            rx="${radius}" fill="${accentColor}" opacity="0.85"/>
      <text x="${bx + barW + 8}" y="${by + barHeight * 0.72}" fill="${labelColor}" font-family="${font}"
            font-size="${Math.round(barHeight * 0.5)}px" opacity="0.7">${item.value}</text>`;
    }).join('\n');
}

/**
 * Treemap-style heatmap grid.
 * @param {Array<{name: string, count: number}>} items
 * @param {object} opts - { x, y, width, height, baseColor, maxColor, labelColor, font }
 * @param {number} progress - 0..1 for fade-in animation
 */
export function heatmapGrid(items, opts, progress = 1) {
    const { x = 0, y = 0, width = 700, height = 300,
        baseColor = '#1a1a2e', maxColor = '#7aa2f7', labelColor = '#e5e9f0',
        font = 'DejaVu Sans' } = opts;
    if (!items.length) return '';

    const cols = Math.ceil(Math.sqrt(items.length));
    const rows = Math.ceil(items.length / cols);
    const cellW = Math.floor((width - (cols - 1) * 6) / cols);
    const cellH = Math.floor((height - (rows - 1) * 6) / rows);
    const maxVal = Math.max(...items.map(i => i.count));
    const radius = 8;

    return items.map((item, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = x + col * (cellW + 6);
        const cy = y + row * (cellH + 6);
        const intensity = item.count / maxVal;
        const opacity = (0.2 + intensity * 0.8) * progress;
        const color = interpolateColor(baseColor, maxColor, intensity);

        return `
      <rect x="${cx}" y="${cy}" width="${cellW}" height="${cellH}"
            rx="${radius}" fill="${color}" opacity="${opacity.toFixed(2)}"/>
      <text x="${cx + cellW / 2}" y="${cy + cellH / 2 + 5}" fill="${labelColor}" font-family="${font}"
            font-size="${Math.min(16, cellW / 6)}px" text-anchor="middle" opacity="${(0.7 * progress).toFixed(2)}">${escSvg(item.name)}</text>
      <text x="${cx + cellW / 2}" y="${cy + cellH / 2 + 22}" fill="${labelColor}" font-family="${font}"
            font-size="${Math.min(13, cellW / 8)}px" text-anchor="middle" opacity="${(0.5 * progress).toFixed(2)}">${item.count} files</text>`;
    }).join('\n');
}

/**
 * Animated counter digit (shows a rounded number at a given progress).
 */
export function counterDigit(target, progress = 1) {
    return Math.round(target * progress);
}

/**
 * Mini sparkline SVG.
 * @param {number[]} values - data points
 * @param {object} opts - { x, y, width, height, color, strokeWidth }
 * @param {number} progress - 0..1 for draw-in animation
 */
export function sparkline(values, opts, progress = 1) {
    const { x = 0, y = 0, width = 300, height = 60, color = '#7aa2f7', strokeWidth = 2.5 } = opts;
    if (!values.length) return '';

    const max = Math.max(...values, 1);
    const step = width / Math.max(1, values.length - 1);
    const visibleCount = Math.ceil(values.length * progress);

    const points = values.slice(0, visibleCount).map((v, i) => {
        const px = x + i * step;
        const py = y + height - (v / max) * height;
        return `${px.toFixed(1)},${py.toFixed(1)}`;
    }).join(' ');

    return `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"
            stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`;
}

// ---- Helpers ----

function escSvg(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
    };
}

function interpolateColor(from, to, t) {
    const f = hexToRgb(from);
    const tt = hexToRgb(to);
    const r = Math.round(f.r + (tt.r - f.r) * t);
    const g = Math.round(f.g + (tt.g - f.g) * t);
    const b = Math.round(f.b + (tt.b - f.b) * t);
    return `rgb(${r},${g},${b})`;
}
