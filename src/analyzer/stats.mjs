// Release Cinema — stats aggregation module

/**
 * Aggregate contributors from a list of commits.
 * De-duplicates by email (lowercased), falls back to author name.
 * Returns sorted by commit count descending.
 */
export function aggregateContributors(commits) {
    const contribMap = new Map();
    for (const c of commits) {
        const key = (c.email && c.email.toLowerCase()) || c.author;
        if (!contribMap.has(key)) {
            contribMap.set(key, { author: c.author, email: c.email || null, count: 0 });
        }
        contribMap.get(key).count++;
    }
    return [...contribMap.values()].sort((a, b) => b.count - a.count);
}

/**
 * Detect new contributors: those with commits in the range but no commits before `from`.
 * Uses git log --all --until to find prior emails.
 */
export function detectNewContributors(contributors, from, { run }) {
    try {
        const fromTs = Number(run(`git show -s --format=%ct ${from}`)) || 0;
        const beforeEmails = new Set(
            run(`git log --all --pretty=format:%ae --until=${fromTs - 1}`)
                .split('\n').map(s => s.trim().toLowerCase()).filter(Boolean)
        );
        return contributors.filter(c => c.email && !beforeEmails.has(c.email.toLowerCase()));
    } catch {
        return [];
    }
}

/**
 * Compute top directories from a list of changed file paths.
 * Returns array of { name, count } sorted by count descending.
 */
export function topDirectories(files, limit = 5) {
    const dirMap = new Map();
    files.forEach(f => {
        const d = f.split('/')[0] || f;
        dirMap.set(d, (dirMap.get(d) || 0) + 1);
    });
    return [...dirMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([name, count]) => ({ name, count }));
}

/**
 * Full analysis of a commit range.
 * Combines commits, files, contributors, newcomers, and directories.
 */
export function analyze(from, to, { run, parseCommits, filesChanged, diffStats }) {
    const commits = parseCommits(from, to);
    const files = filesChanged(from, to);
    const topDirs = topDirectories(files);
    const contributors = aggregateContributors(commits);
    const newContributors = detectNewContributors(contributors, from, { run });
    const diff = diffStats(from, to);

    return {
        range: { from, to },
        stats: {
            commits: commits.length,
            files: files.length,
            dirs: topDirs.length,
            insertions: diff.insertions,
            deletions: diff.deletions
        },
        topCommits: commits.slice(0, 5).map(({ sha, author, date, subject }) => ({ sha, author, date, subject })),
        contributors,
        newContributors,
        topDirs
    };
}
