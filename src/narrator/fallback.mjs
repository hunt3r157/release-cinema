// Release Cinema — smart fallback narrator (no API key needed)
// Generates template-driven narrative storytelling from analysis data.

import { groupCommits, prioritizedGroups } from '../analyzer/grouper.mjs';

/** Pick a random item from an array. */
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

const OPENERS = [
    (v) => `Version ${v} just dropped — here's what's inside.`,
    (v) => `${v} is here, and the team has been busy.`,
    (v) => `Welcome to ${v}. Let's walk through the highlights.`,
    (v) => `Fresh off the press: ${v}. Here's the rundown.`,
    (v) => `${v} has arrived. Here's what changed.`,
];

const SIZE_DESCRIPTORS = {
    small: ['a focused', 'a targeted', 'a lean', 'a precise'],
    medium: ['a solid', 'a well-rounded', 'a comprehensive', 'a productive'],
    large: ['a massive', 'a substantial', 'an ambitious', 'a packed'],
};

const AREA_PHRASES = [
    (dirs) => `The work spanned ${dirs.length} areas of the codebase, with ${dirs[0].name} seeing the most action.`,
    (dirs) => `Most of the changes landed in ${dirs[0].name} (${dirs[0].count} files), followed by ${dirs.length > 1 ? dirs[1].name : 'the rest'}.`,
    (dirs) => `${dirs[0].name} was the hot spot this release with ${dirs[0].count} file changes.`,
];

const CONTRIB_PHRASES = [
    (c, n) => n.length > 0
        ? `${c.length} contributors shipped code, including ${n.length} first-time contributor${n.length > 1 ? 's' : ''}. Welcome aboard!`
        : `${c.length} contributor${c.length > 1 ? 's' : ''} shipped code this release.`,
    (c, n) => n.length > 0
        ? `Shout-out to ${n.map(x => x.author).join(', ')} — their first contribution${n.length > 1 ? 's' : ''}!`
        : `All code was shipped by ${c.length > 1 ? 'the team' : c[0].author}.`,
];

const CLOSERS = [
    'Thanks for shipping. 🚀',
    "That's a wrap. Until next time. 🎬",
    'Ship it. 🚢',
    'Onward. 🚀',
    'Another one in the books. ✅',
];

function releaseSize(commitCount) {
    if (commitCount <= 5) return 'small';
    if (commitCount <= 25) return 'medium';
    return 'large';
}

/**
 * Generate a SceneScript[] from analysis data without an LLM.
 * Produces human-readable narrative text for each scene.
 */
export function generateFallbackScript(analysis) {
    const { range, stats, topCommits, contributors, newContributors, topDirs } = analysis;
    const size = releaseSize(stats.commits);
    const sizeAdj = pick(SIZE_DESCRIPTORS[size]);
    const scenes = [];

    // — Title scene —
    const version = range.to && range.to.startsWith('v') ? range.to : `${range.from} → ${range.to}`;
    scenes.push({
        scene: 'title',
        narration: pick(OPENERS)(version),
        data: { version, from: range.from, to: range.to, date: new Date().toISOString().slice(0, 10) }
    });

    // — Stats overview —
    const statsNarration = `This is ${sizeAdj} release: ${stats.commits} commit${stats.commits !== 1 ? 's' : ''} touching ${stats.files} file${stats.files !== 1 ? 's' : ''}` +
        (stats.insertions || stats.deletions
            ? `, with ${stats.insertions.toLocaleString()} lines added and ${stats.deletions.toLocaleString()} removed.`
            : '.');
    scenes.push({
        scene: 'stats',
        narration: statsNarration,
        data: { ...stats }
    });

    // — Highlights (grouped by type) —
    const groups = groupCommits(topCommits.map(c => ({ ...c, subject: c.subject })));
    const ordered = prioritizedGroups(groups);
    const highlightLines = [];
    for (const g of ordered.slice(0, 3)) {
        const items = g.commits.slice(0, 3).map(c => c.cleanSubject).join(', ');
        highlightLines.push(`${g.emoji} ${g.label}: ${items}`);
    }
    const highlightNarration = highlightLines.length > 0
        ? `Here are the highlights:\n${highlightLines.join('\n')}`
        : 'No highlights to show for this range.';
    scenes.push({
        scene: 'highlights',
        narration: highlightNarration,
        data: { groups: ordered.slice(0, 3).map(g => ({ type: g.type, emoji: g.emoji, label: g.label, count: g.commits.length })) }
    });

    // — Heatmap (changed areas) —
    if (topDirs.length > 0) {
        scenes.push({
            scene: 'heatmap',
            narration: pick(AREA_PHRASES)(topDirs),
            data: { topDirs }
        });
    }

    // — Contributors —
    scenes.push({
        scene: 'contributors',
        narration: pick(CONTRIB_PHRASES)(contributors, newContributors),
        data: { contributors: contributors.slice(0, 8), newContributors: newContributors.slice(0, 5) }
    });

    // — Closing —
    scenes.push({
        scene: 'closing',
        narration: pick(CLOSERS),
        data: {}
    });

    return scenes;
}
