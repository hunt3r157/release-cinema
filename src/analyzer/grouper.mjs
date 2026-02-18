// Release Cinema — semantic commit grouper
// Groups commits by conventional-commit type (feat, fix, refactor, docs, chore, etc.)

const TYPE_PATTERNS = [
    { type: 'feat', emoji: '✨', label: 'Features', pattern: /^feat(\(.*?\))?[!:]/ },
    { type: 'fix', emoji: '🐛', label: 'Bug Fixes', pattern: /^fix(\(.*?\))?[!:]/ },
    { type: 'refactor', emoji: '♻️', label: 'Refactors', pattern: /^refactor(\(.*?\))?[!:]/ },
    { type: 'perf', emoji: '⚡', label: 'Performance', pattern: /^perf(\(.*?\))?[!:]/ },
    { type: 'docs', emoji: '📝', label: 'Documentation', pattern: /^docs(\(.*?\))?[!:]/ },
    { type: 'test', emoji: '🧪', label: 'Tests', pattern: /^test(\(.*?\))?[!:]/ },
    { type: 'ci', emoji: '🔧', label: 'CI/CD', pattern: /^(ci|build)(\(.*?\))?[!:]/ },
    { type: 'style', emoji: '🎨', label: 'Styling', pattern: /^style(\(.*?\))?[!:]/ },
    { type: 'chore', emoji: '🧹', label: 'Chores', pattern: /^chore(\(.*?\))?[!:]/ },
];

/**
 * Classify a single commit subject into a type.
 * Returns the matched type object or a fallback 'other'.
 */
export function classifyCommit(subject) {
    const lower = (subject || '').trim().toLowerCase();
    for (const t of TYPE_PATTERNS) {
        if (t.pattern.test(lower)) return t;
    }
    return { type: 'other', emoji: '📦', label: 'Other Changes', pattern: null };
}

/**
 * Strip the conventional-commit prefix from a subject line.
 * "feat(auth): add login" → "add login"
 * "fix: broken button" → "broken button"
 */
export function stripPrefix(subject) {
    return (subject || '').replace(/^\w+(\(.*?\))?[!:]?\s*/, '').trim() || subject;
}

/**
 * Group commits by conventional-commit type.
 * Returns an object: { feat: { ...typeInfo, commits: [...] }, fix: {...}, ... }
 * Only includes types that have at least one commit.
 */
export function groupCommits(commits) {
    const groups = {};
    for (const commit of commits) {
        const typeInfo = classifyCommit(commit.subject);
        if (!groups[typeInfo.type]) {
            groups[typeInfo.type] = { ...typeInfo, commits: [] };
        }
        groups[typeInfo.type].commits.push({
            ...commit,
            cleanSubject: stripPrefix(commit.subject)
        });
    }
    return groups;
}

/**
 * Get a prioritized list of groups for display.
 * Features first, then fixes, then others. Only non-empty groups.
 */
export function prioritizedGroups(groups) {
    const priority = ['feat', 'fix', 'refactor', 'perf', 'docs', 'test', 'ci', 'style', 'chore', 'other'];
    return priority
        .filter(t => groups[t] && groups[t].commits.length > 0)
        .map(t => groups[t]);
}
