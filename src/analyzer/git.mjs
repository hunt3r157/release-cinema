// Release Cinema — git analysis module
import cp from 'node:child_process';

/** Run a shell command, return trimmed stdout. */
export function run(cmd) {
  return cp.execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }).trim();
}

/** Run a git command in a specific repo directory. */
export function runGit(repo, args) {
  return run(`git -C "${repo}" ${args}`);
}

/** Check if cwd is inside a git repo. */
export function isGitRepo() {
  try { run('git rev-parse --is-inside-work-tree'); return true; } catch { return false; }
}

/** Check if a path is a git repo. */
export function isRepo(repo) {
  try { runGit(repo, 'rev-parse --is-inside-work-tree'); return true; } catch { return false; }
}

/**
 * Resolve a commit range from flags.
 * --auto: detect previous tag → HEAD (or tag → tag if HEAD is on a tag).
 * Otherwise requires --from and --to.
 */
export function resolveRange(flags) {
  if (flags.auto) {
    // If HEAD is exactly on a tag, diff previous tag → this tag
    try {
      const headTag = run('git describe --tags --exact-match');
      if (headTag) {
        const prev = run('git describe --tags --abbrev=0 ' + headTag + '^');
        return { from: prev, to: headTag };
      }
    } catch {}
    // Last tag → HEAD
    try {
      const last = run('git describe --tags --abbrev=0');
      return { from: last, to: 'HEAD' };
    } catch {}
    // No tags: first commit → HEAD
    const first = run('git rev-list --max-parents=0 HEAD').split('\n')[0];
    return { from: first, to: 'HEAD' };
  }
  if (!flags.from || !flags.to) {
    throw new Error('Provide --from and --to, or use --auto');
  }
  return { from: flags.from, to: flags.to };
}

/** Resolve a range for a specific repo path. */
export function resolveRangeForRepo(repo, want) {
  if (want && want.auto) {
    try {
      const headTag = runGit(repo, 'describe --tags --exact-match');
      if (headTag) {
        const prev = runGit(repo, 'describe --tags --abbrev=0 ' + headTag + '^');
        return { from: prev, to: headTag };
      }
    } catch {}
    try {
      const last = runGit(repo, 'describe --tags --abbrev=0');
      return { from: last, to: 'HEAD' };
    } catch {}
    const first = runGit(repo, 'rev-list --max-parents=0 HEAD').split('\n')[0];
    return { from: first, to: 'HEAD' };
  }
  if (!want || !want.from || !want.to) {
    throw new Error('Provide --from and --to, or use --auto');
  }
  return { from: want.from, to: want.to };
}

/**
 * Parse commits in a range. Returns an array of commit objects.
 * Each commit has: sha, author, email, date, subject
 */
export function parseCommits(from, to) {
  const fmt = '%h|%an|%ae|%ad|%s';
  const log = run(`git log --date=short --pretty=format:"${fmt}" ${from}..${to}`);
  const lines = log ? log.split('\n') : [];
  return lines.filter(Boolean).map(l => {
    const [sha, author, email, date, subject] = l.split('|');
    return { sha, author, email, date, subject };
  });
}

/** Parse commits for a specific repo path. */
export function parseCommitsForRepo(repo, from, to) {
  const fmt = '%h|%an|%ae|%ad|%s';
  const log = runGit(repo, `log --date=short --pretty=format:"${fmt}" ${from}..${to}`);
  const lines = log ? log.split('\n') : [];
  return lines.filter(Boolean).map(l => {
    const [sha, author, email, date, subject] = l.split('|');
    return { sha, author, email, date, subject };
  });
}

/** Get list of files changed between two refs. */
export function filesChanged(from, to) {
  return run(`git diff --name-only ${from}..${to}`).split('\n').filter(Boolean);
}

/** Get files changed for a specific repo. */
export function filesChangedForRepo(repo, from, to) {
  return runGit(repo, `diff --name-only ${from}..${to}`).split('\n').filter(Boolean);
}

/** Get diff stats (insertions/deletions) for a range. */
export function diffStats(from, to) {
  try {
    const stat = run(`git diff --shortstat ${from}..${to}`);
    const ins = stat.match(/(\d+) insertion/);
    const del = stat.match(/(\d+) deletion/);
    return {
      insertions: ins ? Number(ins[1]) : 0,
      deletions: del ? Number(del[1]) : 0
    };
  } catch {
    return { insertions: 0, deletions: 0 };
  }
}
