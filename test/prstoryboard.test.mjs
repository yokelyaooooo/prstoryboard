import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEMO_DIFF,
  DEMO_SOURCE,
  DEMO_TITLE,
  buildStoryboard,
  classifyChapter,
  parseUnifiedDiff,
  renderBadgeSvg,
  renderHeroCardSvg,
  renderHtmlReport,
  renderMarkdownReport,
  renderTerminalReport,
  resolveDiffInput,
  safeJsonForScript,
} from '../dist/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, '../dist/cli.js');

function withTempDir(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'prstoryboard-test-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('diff-parser', () => {
  it('parses demo diff with exact hunk line counts and zero mismatches', () => {
    const files = parseUnifiedDiff(DEMO_DIFF);
    assert.equal(files.length, 9);
    for (const f of files) {
      assert.ok(f.hunks.length > 0, `expected hunks for ${f.path}`);
      for (const h of f.hunks) {
        const oldCount = h.lines.filter((l) => l.kind === 'context' || l.kind === 'delete').length;
        const newCount = h.lines.filter((l) => l.kind === 'context' || l.kind === 'add').length;
        assert.equal(oldCount, h.oldLines, `oldLines mismatch in ${f.path} ${h.header}`);
        assert.equal(newCount, h.newLines, `newLines mismatch in ${f.path} ${h.header}`);
      }
      const sumAdd = f.hunks.reduce((s, h) => s + h.additions, 0);
      const sumDel = f.hunks.reduce((s, h) => s + h.deletions, 0);
      assert.equal(f.additions, sumAdd);
      assert.equal(f.deletions, sumDel);
    }
  });

  it('handles renamed files, binary files, added/deleted files, and no-newline markers', () => {
    const patch = [
      'diff --git a/src/oldName.ts b/src/newName.ts',
      'similarity index 92%',
      'rename from src/oldName.ts',
      'rename to src/newName.ts',
      'index 1111111..2222222 100644',
      '--- a/src/oldName.ts',
      '+++ b/src/newName.ts',
      '@@ -1,2 +1,3 @@',
      ' export const a = 1;',
      '-export const b = 2;',
      '+export const b = 3;',
      '+export const c = 4;',
      '\\ No newline at end of file',
      'diff --git a/assets/logo.png b/assets/logo.png',
      'new file mode 100644',
      'index 0000000..9999999',
      'Binary files /dev/null and b/assets/logo.png differ',
      'diff --git a/src/legacy.js b/src/legacy.js',
      'deleted file mode 100644',
      'index abcdef1..0000000',
      '--- a/src/legacy.js',
      '+++ /dev/null',
      '@@ -1,2 +0,0 @@',
      '-export function removedLegacy() {}',
      '-export const oldFlag = true;',
    ].join('\n');

    const files = parseUnifiedDiff(patch);
    assert.equal(files.length, 3);

    const renamed = files[0];
    assert.equal(renamed.kind, 'renamed');
    assert.equal(renamed.oldPath, 'src/oldName.ts');
    assert.equal(renamed.path, 'src/newName.ts');
    assert.equal(renamed.additions, 2);
    assert.equal(renamed.deletions, 1);
    assert.ok(renamed.hunks[0].lines.some((l) => l.kind === 'meta'));

    const binary = files[1];
    assert.equal(binary.kind, 'added');
    assert.equal(binary.isBinary, true);
    assert.equal(binary.additions, 0);

    const deleted = files[2];
    assert.equal(deleted.kind, 'deleted');
    assert.equal(deleted.path, 'src/legacy.js');
    assert.equal(deleted.deletions, 2);
    assert.ok(deleted.exportsRemoved.some((e) => e.name === 'removedLegacy'));
  });

  it('parses standalone unified patch without diff --git header and extracts multi-language symbols', () => {
    const patch = [
      '--- a/app/service.py',
      '+++ b/app/service.py',
      '@@ -1,2 +1,5 @@',
      ' import os',
      '+from app.models import User',
      '+def charge_user(user_id: str, amount: int) -> bool:',
      '+    return True',
      '--- a/pkg/auth/verifier.go',
      '+++ b/pkg/auth/verifier.go',
      '@@ -1,1 +1,4 @@',
      ' package auth',
      '+import "crypto/hmac"',
      '+func VerifyToken(token string) bool {',
      '+    return len(token) > 0',
      '+}',
      '--- a/src/lib.rs',
      '+++ b/src/lib.rs',
      '@@ -1,1 +1,3 @@',
      ' use crate::types;',
      '+pub fn parse_frame(buf: &[u8]) -> usize {',
      '+    buf.len()',
      '+}',
    ].join('\n');

    const files = parseUnifiedDiff(patch);
    assert.equal(files.length, 3);
    assert.equal(files[0].language, 'py');
    assert.ok(files[0].symbols.some((s) => s.name === 'charge_user' && s.exported));
    assert.ok(files[0].imports.some((i) => i.raw === 'app.models' && i.kind === 'local'));

    assert.equal(files[1].language, 'go');
    assert.ok(files[1].symbols.some((s) => s.name === 'VerifyToken' && s.exported));

    assert.equal(files[2].language, 'rs');
    assert.ok(files[2].symbols.some((s) => s.name === 'parse_frame' && s.exported));
  });
});

describe('story-engine', () => {
  it('orders demo diff chapters logically with exact targeted risk signals', () => {
    const files = parseUnifiedDiff(DEMO_DIFF);
    const report = buildStoryboard(files, {
      title: DEMO_TITLE,
      sourceLabel: DEMO_SOURCE,
      generatedAt: '2026-12-20T00:00:00.000Z',
    });

    assert.deepEqual(
      report.chapters.map((c) => c.id),
      ['data', 'core', 'interface', 'ui', 'tests', 'config', 'docs'],
    );

    const missingTests = report.findings.filter((f) => f.category === 'missing-test');
    assert.equal(missingTests.length, 1);
    assert.equal(missingTests[0].filePath, 'src/billing/pricing.ts');

    const breakingExports = report.findings.filter((f) => f.category === 'breaking-export');
    assert.equal(breakingExports.length, 1);
    assert.match(breakingExports[0].title, /calculateSeatPrice/);

    const debugFlags = report.findings.filter((f) => f.category === 'debug-hygiene');
    assert.equal(debugFlags.length, 1);
    assert.equal(debugFlags[0].filePath, 'src/billing/settlement.ts');

    // Graph connects settlement.test.ts -> settlement.ts and migration -> types/core
    assert.ok(report.graph.edges.some((e) => e.kind === 'test-covers'));
    assert.ok(report.graph.edges.some((e) => e.kind === 'import'));
    assert.ok(report.graph.edges.some((e) => e.kind === 'migration-feeds'));
    assert.ok(report.meta.estimatedMinutes >= 1);
    assert.ok(report.checklist.length >= 4);
  });

  it('orders imported modules before consumers within the same chapter', () => {
    const patch = [
      'diff --git a/src/a-consumer.ts b/src/a-consumer.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/src/a-consumer.ts',
      '@@ -0,0 +1,3 @@',
      "+import { helper } from './z-helper.js';",
      '+export function run() { return helper(); }',
      '+export const ready = true;',
      'diff --git a/src/z-helper.ts b/src/z-helper.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/src/z-helper.ts',
      '@@ -0,0 +1,2 @@',
      '+export function helper() { return 42; }',
      '+export const version = 1;',
    ].join('\n');

    const report = buildStoryboard(parseUnifiedDiff(patch), { title: 'Order test', sourceLabel: 'unit' });
    const core = report.chapters.find((c) => c.id === 'core');
    assert.ok(core);
    assert.equal(core.files[0].file.path, 'src/z-helper.ts');
    assert.equal(core.files[1].file.path, 'src/a-consumer.ts');
  });

  it('detects destructive SQL, removed exports, swallowed errors, CI write-all, and giant PR size', () => {
    const bigLines = Array.from({ length: 820 }, (_, i) => `+export const v${i} = ${i};`).join('\n');
    const patch = [
      'diff --git a/db/001_drop.sql b/db/001_drop.sql',
      '--- a/db/001_drop.sql',
      '+++ b/db/001_drop.sql',
      '@@ -1,1 +1,2 @@',
      ' SELECT 1;',
      '+DROP TABLE legacy_sessions;',
      'diff --git a/src/core/api.ts b/src/core/api.ts',
      '--- a/src/core/api.ts',
      '+++ b/src/core/api.ts',
      '@@ -1,2 +1,4 @@',
      '-export function oldEndpoint(id: string) { return id; }',
      '+export function runQuery(id: string) {',
      '+  try { return `SELECT * FROM users WHERE id = ${id}`; } catch (e) {}',
      '+  debugger;',
      '+}',
      'diff --git a/.github/workflows/deploy.yml b/.github/workflows/deploy.yml',
      '--- a/.github/workflows/deploy.yml',
      '+++ b/.github/workflows/deploy.yml',
      '@@ -1,1 +1,2 @@',
      ' name: Deploy',
      '+permissions: write-all',
      'diff --git a/src/generated.ts b/src/generated.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/src/generated.ts',
      `@@ -0,0 +1,820 @@`,
      bigLines,
    ].join('\n');

    const report = buildStoryboard(parseUnifiedDiff(patch), { title: 'Risky PR', sourceLabel: 'unit' });
    const cats = new Set(report.findings.map((f) => f.category));
    assert.ok(cats.has('data-migration'));
    assert.ok(cats.has('breaking-export'));
    assert.ok(cats.has('swallowed-error'));
    assert.ok(cats.has('security-auth'));
    assert.ok(cats.has('debug-hygiene'));
    assert.ok(cats.has('infra-lock'));
    assert.ok(cats.has('pr-size'));
    assert.equal(report.meta.overallRiskLevel, 'critical');
  });

  it('classifies chapters accurately across conventions', () => {
    const mk = (p, lang = 'ts') => ({
      id: p, path: p, oldPath: null, kind: 'modified', isBinary: false,
      language: lang, additions: 1, deletions: 0, hunks: [], symbols: [],
      imports: [], exportsAdded: [], exportsRemoved: [], exportsModified: [], sqlTables: [], rawHeaders: [],
    });
    assert.equal(classifyChapter(mk('db/migrations/01.sql', 'sql')), 'data');
    assert.equal(classifyChapter(mk('src/types.ts', 'ts')), 'data');
    assert.equal(classifyChapter(mk('src/domain/calc.ts', 'ts')), 'core');
    assert.equal(classifyChapter(mk('src/routes/users.ts', 'ts')), 'interface');
    assert.equal(classifyChapter(mk('src/components/Card.tsx', 'tsx')), 'ui');
    assert.equal(classifyChapter(mk('tests/calc.test.ts', 'ts')), 'tests');
    assert.equal(classifyChapter(mk('.github/workflows/ci.yml', 'github-workflow')), 'config');
    assert.equal(classifyChapter(mk('docs/guide.md', 'md')), 'docs');
  });
});

describe('reporters & security', () => {
  it('neutralizes XSS payloads and produces syntactically valid inline JS', () => {
    const payload = '</script><img src=x onerror="alert(1)">\u2028\u2029';
    const patch = [
      'diff --git a/src/xss.ts b/src/xss.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/src/xss.ts',
      '@@ -0,0 +1,2 @@',
      `+export const bad = ${JSON.stringify(payload)};`,
      '+export const ok = 1;',
    ].join('\n');

    const report = buildStoryboard(parseUnifiedDiff(patch), {
      title: `PR ${payload}`,
      sourceLabel: 'xss.patch',
    });

    const encoded = safeJsonForScript(report);
    assert.ok(!encoded.includes('</script>'));
    assert.ok(!encoded.includes('\u2028'));
    assert.ok(!encoded.includes('\u2029'));

    const html = renderHtmlReport(report);
    assert.ok(!html.includes('<img src=x onerror='));
    assert.ok(html.includes('&lt;/script&gt;&lt;img'));

    const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length >= 2);
    const jsonScript = scripts.find((s) => s[0].includes('application/json'));
    const execScript = scripts.find((s) => !s[0].includes('application/json'));
    assert.ok(jsonScript && execScript);
    assert.doesNotThrow(() => JSON.parse(jsonScript[1]));
    assert.doesNotThrow(() => new Function(execScript[1]));
  });

  it('renders valid SVG hero card, badge SVG, markdown summary, and colorless terminal text', () => {
    const report = buildStoryboard(parseUnifiedDiff(DEMO_DIFF), {
      title: DEMO_TITLE,
      sourceLabel: DEMO_SOURCE,
    });

    const hero = renderHeroCardSvg(report);
    assert.match(hero, /viewBox="0 0 1200 630"/);
    assert.match(hero, /PRSTORYBOARD \/\/ A-01/);
    assert.match(hero, /<\/svg>\s*$/);

    const badge = renderBadgeSvg(report);
    assert.match(badge, /^<svg /);
    assert.match(badge, /prstoryboard/);

    const md = renderMarkdownReport(report);
    assert.match(md, /## PR Storyboard/);
    assert.match(md, /### Recommended Reading Order/);
    assert.match(md, /### Reviewer Checklist/);
    assert.match(md, /- \[ \] \*\*\[MUST\]\*\*/);

    const term = renderTerminalReport(report, { color: false });
    assert.ok(!term.includes('\x1b['));
    assert.match(term, /CHAPTER TIMELINE/);
    assert.match(term, /RISK & ATTENTION HEATMAP/);
  });
});

describe('git integration & CLI e2e', () => {
  it('reads diffs from a real local temp git repository', () => {
    withTempDir((dir) => {
      const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      git('init');
      git('config', 'user.email', 'test@example.com');
      git('config', 'user.name', 'Test User');

      writeFileSync(path.join(dir, 'calc.ts'), 'export function add(a: number, b: number) { return a + b; }\n', 'utf8');
      git('add', '.');
      git('commit', '-m', 'chore: initial commit');

      // Working tree modification
      writeFileSync(
        path.join(dir, 'calc.ts'),
        'export function add(a: number, b: number, c = 0) { console.log(a); return a + b + c; }\n',
        'utf8',
      );
      const resolved = resolveDiffInput(undefined, dir);
      assert.match(resolved.sourceLabel, /working tree/);
      const report = buildStoryboard(parseUnifiedDiff(resolved.diffText), resolved);
      assert.equal(report.meta.totalFiles, 1);
      assert.ok(report.findings.some((f) => f.category === 'breaking-export'));
      assert.ok(report.findings.some((f) => f.category === 'debug-hygiene'));

      // Commit & test HEAD~1..HEAD fallback
      git('add', '.');
      git('commit', '-m', 'feat: add third operand');
      const committed = resolveDiffInput(undefined, dir);
      assert.equal(committed.sourceLabel, 'git diff HEAD~1..HEAD');
      assert.equal(committed.title, 'feat: add third operand');
    });
  });

  it('runs CLI end-to-end with --demo, export flags, --json, and --fail-on-risk', () => {
    withTempDir((dir) => {
      const htmlFile = path.join(dir, 'story.html');
      const svgFile = path.join(dir, 'card.svg');
      const badgeFile = path.join(dir, 'badge.svg');
      const mdFile = path.join(dir, 'pr.md');
      const jsonFile = path.join(dir, 'report.json');

      const res = spawnSync(
        process.execPath,
        [CLI_PATH, '--demo', '--html', htmlFile, '--svg', svgFile, '--badge', badgeFile, '--markdown', mdFile, '--json', jsonFile, '--no-color'],
        { encoding: 'utf8' },
      );
      assert.equal(res.status, 0, res.stderr);
      assert.match(res.stdout, /CHAPTER TIMELINE/);
      assert.ok(readFileSync(htmlFile, 'utf8').includes('<!DOCTYPE html>'));
      assert.ok(readFileSync(svgFile, 'utf8').includes('viewBox="0 0 1200 630"'));
      assert.ok(readFileSync(badgeFile, 'utf8').includes('prstoryboard'));
      assert.ok(readFileSync(mdFile, 'utf8').includes('## PR Storyboard'));
      const parsedJson = JSON.parse(readFileSync(jsonFile, 'utf8'));
      assert.equal(parsedJson.meta.totalFiles, 9);

      // --json stdout
      const jsonOut = spawnSync(process.execPath, [CLI_PATH, '--demo', '--json'], { encoding: 'utf8' });
      assert.equal(jsonOut.status, 0, jsonOut.stderr);
      assert.equal(JSON.parse(jsonOut.stdout).chapters.length, 7);

      // --version / --help
      const ver = spawnSync(process.execPath, [CLI_PATH, '--version'], { encoding: 'utf8' });
      assert.equal(ver.status, 0);
      assert.equal(ver.stdout.trim(), '0.1.0');

      const help = spawnSync(process.execPath, [CLI_PATH, '--help'], { encoding: 'utf8' });
      assert.equal(help.status, 0);
      assert.match(help.stdout, /--fail-on-risk/);

      // --fail-on-risk triggers exit code 2 on high-risk patch
      const riskyPatch = path.join(dir, 'risky.patch');
      writeFileSync(
        riskyPatch,
        [
          'diff --git a/db/drop.sql b/db/drop.sql',
          '--- a/db/drop.sql',
          '+++ b/db/drop.sql',
          '@@ -1,1 +1,2 @@',
          ' SELECT 1;',
          '+DROP TABLE users;',
        ].join('\n'),
        'utf8',
      );
      const gated = spawnSync(process.execPath, [CLI_PATH, riskyPatch, '--fail-on-risk', 'high', '--no-color'], {
        encoding: 'utf8',
      });
      assert.equal(gated.status, 2);
      assert.match(gated.stderr, /Risk gate failed/);
    });
  });
});
