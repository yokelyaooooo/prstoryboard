import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export interface DiffInput {
  diffText: string;
  sourceLabel: string;
  title: string;
}

function runGit(args: string[], cwd: string): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function tryGit(args: string[], cwd: string): string | null {
  try {
    return runGit(args, cwd);
  } catch {
    return null;
  }
}

function getBranchTitle(cwd: string, fallback: string): string {
  const branch = tryGit(['rev-parse', '--abbrev-ref', 'HEAD'], cwd)?.trim();
  if (branch && branch !== 'HEAD') {
    return `Changes on ${branch}`;
  }
  return fallback;
}

function getLatestCommitSubject(cwd: string): string | null {
  const subj = tryGit(['log', '-1', '--pretty=%s'], cwd)?.trim();
  return subj || null;
}

export function resolveDiffInput(target?: string, cwd: string = process.cwd()): DiffInput {
  // 1. Patch file check
  if (target) {
    const candidate = path.resolve(cwd, target);
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      const diffText = readFileSync(candidate, 'utf8');
      const base = path.basename(candidate);
      return {
        diffText,
        sourceLabel: base,
        title: `Patch review: ${base}`,
      };
    }

    // 2. Explicit git staged alias
    if (target === 'staged' || target === '--cached' || target === '--staged') {
      const diffText = runGit(['diff', '--cached', '--no-color', '--find-renames'], cwd);
      return {
        diffText,
        sourceLabel: 'git diff --cached',
        title: getBranchTitle(cwd, 'Staged changes'),
      };
    }

    // Reject arbitrary CLI flags masquerading as git refs
    if (target.startsWith('-')) {
      throw new Error(`Unknown option or patch file: ${target}`);
    }

    // 3. Explicit git range or ref
    const diffText = runGit(['diff', '--no-color', '--find-renames', target], cwd);
    const title = target.includes('..')
      ? `Compare ${target}`
      : (getLatestCommitSubject(cwd) ?? `Diff vs ${target}`);
    return {
      diffText,
      sourceLabel: `git diff ${target}`,
      title,
    };
  }

  // 4. Default auto-discovery: unstaged -> staged -> HEAD~1..HEAD -> git show HEAD
  const insideRepo = tryGit(['rev-parse', '--is-inside-work-tree'], cwd)?.trim();
  if (insideRepo !== 'true') {
    throw new Error(
      'Not inside a git repository. Pass a .patch file path, a git range, or run with --demo.',
    );
  }

  const unstaged = runGit(['diff', '--no-color', '--find-renames'], cwd);
  if (unstaged.trim().length > 0) {
    return {
      diffText: unstaged,
      sourceLabel: 'git diff (working tree)',
      title: getBranchTitle(cwd, 'Working tree changes'),
    };
  }

  const staged = runGit(['diff', '--cached', '--no-color', '--find-renames'], cwd);
  if (staged.trim().length > 0) {
    return {
      diffText: staged,
      sourceLabel: 'git diff --cached',
      title: getBranchTitle(cwd, 'Staged changes'),
    };
  }

  const lastRange = tryGit(['diff', '--no-color', '--find-renames', 'HEAD~1..HEAD'], cwd);
  if (lastRange && lastRange.trim().length > 0) {
    return {
      diffText: lastRange,
      sourceLabel: 'git diff HEAD~1..HEAD',
      title: getLatestCommitSubject(cwd) ?? 'Latest commit',
    };
  }

  const showHead = tryGit(['show', '--format=', '--no-color', '--find-renames', 'HEAD'], cwd);
  if (showHead && showHead.trim().length > 0) {
    return {
      diffText: showHead,
      sourceLabel: 'git show HEAD',
      title: getLatestCommitSubject(cwd) ?? 'Initial commit',
    };
  }

  return {
    diffText: '',
    sourceLabel: 'git diff',
    title: getBranchTitle(cwd, 'No changes detected'),
  };
}
