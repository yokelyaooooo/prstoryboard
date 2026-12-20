import path from 'node:path';
import type {
  Chapter,
  ChapterId,
  ChecklistItem,
  FileAnalysis,
  FileDiff,
  GraphEdge,
  GraphNode,
  ImpactGraph,
  RiskFinding,
  RiskLevel,
  StoryboardReport,
} from './types.js';

export const TOOL_VERSION = '0.1.0';

interface ChapterDef {
  id: ChapterId;
  code: string;
  title: string;
  subtitle: string;
  why: string;
}

const CHAPTER_DEFS: ChapterDef[] = [
  {
    id: 'data',
    code: 'CH-01',
    title: 'Data & Types',
    subtitle: 'Schema migrations, entities, and shared contracts',
    why: 'Start with the source of truth. Understanding table shapes and TypeScript/domain types first makes every downstream change effortless to verify.',
  },
  {
    id: 'core',
    code: 'CH-02',
    title: 'Core Logic',
    subtitle: 'Business rules, algorithms, and domain services',
    why: 'With the data contracts in mind, inspect the actual behavioral changes and state transitions before looking at transport wiring.',
  },
  {
    id: 'interface',
    code: 'CH-03',
    title: 'Interface & Routes',
    subtitle: 'API endpoints, handlers, middleware, and CLI entrypoints',
    why: 'Verify how external callers invoke the new core behavior — auth checks, validation, status codes, and error boundaries live here.',
  },
  {
    id: 'ui',
    code: 'CH-04',
    title: 'UI & View Layer',
    subtitle: 'Components, templates, styles, and user-facing rendering',
    why: 'Confirm the presentation layer stays faithful to the updated data types and displays loading, empty, and error states cleanly.',
  },
  {
    id: 'tests',
    code: 'CH-05',
    title: 'Tests & Verification',
    subtitle: 'Unit, integration, and fixture updates',
    why: 'Cross-check claimed behavior against assertions. Spot edge cases or changed core modules that have no companion test coverage.',
  },
  {
    id: 'config',
    code: 'CH-06',
    title: 'Config & Infra',
    subtitle: 'CI workflows, lockfiles, Docker, and environment settings',
    why: 'Audit build/deploy permissions, runtime environment keys, and dependency changes that can affect production outside app code.',
  },
  {
    id: 'docs',
    code: 'CH-07',
    title: 'Docs & Notes',
    subtitle: 'README updates, migration guides, and changelogs',
    why: 'Wrap up by checking that public documentation and usage examples match the updated signatures and operational behavior.',
  },
];

const CHAPTER_ORDER: ChapterId[] = CHAPTER_DEFS.map((c) => c.id);

export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

export function classifyChapter(file: FileDiff): ChapterId {
  const p = file.path.replace(/\\/g, '/').toLowerCase();
  const base = path.posix.basename(p);

  // Tests first (avoid misclassifying tests/billing.test.ts as core or ui)
  if (
    /(?:^|\/)(?:test|tests|__tests__|spec|specs|e2e)\//.test(p) ||
    /\.(?:test|spec)\.[a-z0-9]+$/.test(base) ||
    /_test\.go$/.test(base) ||
    /^test_.*\.py$/.test(base)
  ) {
    return 'tests';
  }

  // Docs
  if (
    file.language === 'md' ||
    /(?:^|\/)docs?\//.test(p) ||
    base === 'license' ||
    base === 'contributing' ||
    base.startsWith('changelog') ||
    base.startsWith('readme')
  ) {
    return 'docs';
  }

  // Config & Infra
  if (
    file.language === 'github-workflow' ||
    file.language === 'dockerfile' ||
    file.language === 'lock' ||
    file.language === 'env' ||
    /(?:^|\/)(?:\.github|\.gitlab|k8s|helm|terraform|infra|deploy|ci)\//.test(p) ||
    /^(?:package\.json|tsconfig.*\.json|eslint.*|prettier.*|vite\.config.*|jest\.config.*|vitest\.config.*|pyproject\.toml|cargo\.toml|go\.mod|docker-compose.*|makefile)$/.test(base)
  ) {
    return 'config';
  }

  // Data & Types
  if (
    file.language === 'sql' ||
    file.language === 'graphql' ||
    file.language === 'proto' ||
    /(?:^|\/)(?:migrations?|schema|schemas|models?|entities|types|contracts|db|database|prisma|drizzle)\//.test(p) ||
    base === 'types.ts' ||
    base === 'types.js' ||
    base.endsWith('.d.ts') ||
    base.endsWith('.types.ts')
  ) {
    return 'data';
  }

  // UI & View Layer
  if (
    file.language === 'tsx' ||
    file.language === 'jsx' ||
    file.language === 'vue' ||
    file.language === 'svelte' ||
    file.language === 'css' ||
    file.language === 'html' ||
    /(?:^|\/)(?:components?|pages?|views?|ui|layouts?|screens?|styles?|public)\//.test(p)
  ) {
    return 'ui';
  }

  // Interface / Routes / CLI
  if (
    /(?:^|\/)(?:routes?|api|controllers?|handlers?|endpoints?|middleware|server|cmd|cli|bin|rpc|webhooks?)\//.test(p) ||
    /^(?:cli|server|app|router|routes|handler|handlers|index\.route)\.[a-z0-9]+$/.test(base)
  ) {
    return 'interface';
  }

  // Default: Core Logic
  return 'core';
}

function stripExtForMatch(p: string): string {
  return p.replace(/\.(?:[cm]?[jt]sx?|py|go|rs|vue|svelte)$/i, '');
}

function resolveLocalImport(fromFile: FileDiff, rawImport: string, allFiles: FileDiff[]): FileDiff | null {
  const fromDir = path.posix.dirname(fromFile.path.replace(/\\/g, '/'));
  let candidateBase: string;

  if (rawImport.startsWith('.')) {
    candidateBase = path.posix.normalize(path.posix.join(fromDir, rawImport));
  } else if (rawImport.startsWith('@/') || rawImport.startsWith('~/')) {
    candidateBase = path.posix.normalize(`src/${rawImport.slice(2)}`);
  } else if (fromFile.language === 'py') {
    candidateBase = rawImport.replace(/\./g, '/');
  } else if (fromFile.language === 'rs' && rawImport.startsWith('crate::')) {
    candidateBase = `src/${rawImport.slice('crate::'.length).split('::')[0]}`;
  } else if (fromFile.language === 'go') {
    const suffix = rawImport.split('/').pop() ?? rawImport;
    return allFiles.find((f) => f.id !== fromFile.id && f.language === 'go' && f.path.includes(`/${suffix}/`)) ?? null;
  } else {
    return null;
  }

  const strippedCandidate = stripExtForMatch(candidateBase);
  for (const other of allFiles) {
    if (other.id === fromFile.id) continue;
    const otherPath = other.path.replace(/\\/g, '/');
    const otherStripped = stripExtForMatch(otherPath);
    if (
      otherPath === candidateBase ||
      otherStripped === strippedCandidate ||
      otherStripped === `${strippedCandidate}/index` ||
      otherPath === `${candidateBase}/index.ts` ||
      otherPath === `${candidateBase}/index.js`
    ) {
      return other;
    }
  }
  return null;
}

function baseStem(filePath: string): string {
  const base = path.posix.basename(filePath.replace(/\\/g, '/'));
  return base
    .replace(/\.(?:test|spec)\.[a-z0-9]+$/i, '')
    .replace(/_test\.go$/i, '')
    .replace(/^test_/i, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .toLowerCase();
}

function findDependencies(files: FileDiff[], chapterMap: Map<string, ChapterId>): {
  dependsOn: Map<string, Set<string>>;
  dependedBy: Map<string, Set<string>>;
  edges: GraphEdge[];
} {
  const dependsOn = new Map<string, Set<string>>();
  const dependedBy = new Map<string, Set<string>>();
  const edges: GraphEdge[] = [];
  const edgeSeen = new Set<string>();

  for (const f of files) {
    dependsOn.set(f.id, new Set());
    dependedBy.set(f.id, new Set());
  }

  const addEdge = (from: string, to: string, kind: GraphEdge['kind'], label: string) => {
    if (from === to) return;
    const key = `${from}->${to}:${kind}`;
    if (edgeSeen.has(key)) return;
    edgeSeen.add(key);
    edges.push({ from, to, kind, label });
    if (kind === 'import') {
      dependsOn.get(from)?.add(to);
      dependedBy.get(to)?.add(from);
    }
  };

  // 1. Direct local imports
  for (const f of files) {
    const fChapter = chapterMap.get(f.id);
    for (const imp of f.imports) {
      if (imp.kind !== 'local') continue;
      const target = resolveLocalImport(f, imp.raw, files);
      if (!target) continue;
      if (fChapter === 'tests') {
        addEdge(f.id, target.id, 'test-covers', 'tests');
      } else {
        addEdge(f.id, target.id, 'import', 'imports');
      }
    }
  }

  // 2. Fallback filename matching for test coverage edges
  for (const testFile of files) {
    if (chapterMap.get(testFile.id) !== 'tests') continue;
    const stem = baseStem(testFile.path);
    if (!stem || stem.length < 3) continue;
    for (const srcFile of files) {
      const srcCh = chapterMap.get(srcFile.id);
      if (srcCh !== 'core' && srcCh !== 'interface' && srcCh !== 'data' && srcCh !== 'ui') continue;
      if (baseStem(srcFile.path) === stem) {
        addEdge(testFile.id, srcFile.id, 'test-covers', 'tests');
      }
    }
  }

  // 3. SQL migration -> consumer files referencing same table name
  const sqlFiles = files.filter((f) => f.language === 'sql' && f.sqlTables.length > 0);
  for (const sqlFile of sqlFiles) {
    for (const other of files) {
      if (other.id === sqlFile.id || other.language === 'sql') continue;
      const otherCh = chapterMap.get(other.id);
      if (otherCh !== 'data' && otherCh !== 'core' && otherCh !== 'interface') continue;
      const sharedTable = sqlFile.sqlTables.find((tbl) => {
        if (other.sqlTables.includes(tbl)) return true;
        const lowerContent = other.hunks
          .flatMap((h) => h.lines.map((l) => l.content))
          .join('\n')
          .toLowerCase();
        if (lowerContent.includes(tbl)) return true;
        // Match camelCase/PascalCase type definitions like SubscriptionRecord for `subscriptions`
        const singular = tbl.endsWith('s') ? tbl.slice(0, -1) : tbl;
        const compact = singular.replace(/_/g, '');
        return compact.length >= 6 && other.symbols.some((s) => s.name.toLowerCase().includes(compact));
      });
      if (sharedTable) {
        addEdge(sqlFile.id, other.id, 'migration-feeds', sharedTable);
      }
    }
  }

  return { dependsOn, dependedBy, edges };
}

function topologicalOrderWithinChapter(
  chapterFiles: FileDiff[],
  dependsOn: Map<string, Set<string>>,
): FileDiff[] {
  const ids = new Set(chapterFiles.map((f) => f.id));
  const byId = new Map(chapterFiles.map((f) => [f.id, f]));
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const f of chapterFiles) {
    inDegree.set(f.id, 0);
    adjacency.set(f.id, []);
  }

  // If A depends on B (inside same chapter), B should be read before A: B -> A
  for (const f of chapterFiles) {
    const deps = dependsOn.get(f.id) ?? new Set<string>();
    for (const depId of deps) {
      if (!ids.has(depId)) continue;
      adjacency.get(depId)?.push(f.id);
      inDegree.set(f.id, (inDegree.get(f.id) ?? 0) + 1);
    }
  }

  const compareTie = (a: FileDiff, b: FileDiff): number => {
    // Migrations/SQL before types in data chapter
    if (a.language === 'sql' && b.language !== 'sql') return -1;
    if (b.language === 'sql' && a.language !== 'sql') return 1;
    const churnDiff = (b.additions + b.deletions) - (a.additions + a.deletions);
    if (churnDiff !== 0) return churnDiff;
    return a.path.localeCompare(b.path);
  };

  const queue = chapterFiles
    .filter((f) => (inDegree.get(f.id) ?? 0) === 0)
    .sort(compareTie);
  const result: FileDiff[] = [];

  while (queue.length > 0) {
    const node = queue.shift()!;
    result.push(node);
    for (const nextId of adjacency.get(node.id) ?? []) {
      const nextDeg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDeg);
      if (nextDeg === 0) {
        const nextFile = byId.get(nextId);
        if (nextFile) {
          queue.push(nextFile);
          queue.sort(compareTie);
        }
      }
    }
  }

  // Append any cycle participants deterministically
  if (result.length < chapterFiles.length) {
    const seen = new Set(result.map((f) => f.id));
    const remaining = chapterFiles.filter((f) => !seen.has(f.id)).sort(compareTie);
    result.push(...remaining);
  }

  return result;
}

function findLine(file: FileDiff, re: RegExp, onlyAdded = true): { line: number; content: string } | null {
  for (const hunk of file.hunks) {
    for (const dl of hunk.lines) {
      if (onlyAdded && dl.kind !== 'add') continue;
      if (!onlyAdded && dl.kind !== 'add' && dl.kind !== 'context') continue;
      if (re.test(dl.content)) {
        return { line: dl.newLine ?? hunk.newStart, content: dl.content.trim() };
      }
    }
  }
  return null;
}

function analyzeFileRisks(
  file: FileDiff,
  chapter: ChapterId,
  totalChurn: number,
  coveredByTest: boolean,
  findingCounter: () => string,
): { findings: RiskFinding[]; isHotspot: boolean; missingCompanionTest: boolean; riskScore: number } {
  const findings: RiskFinding[] = [];
  const churn = file.additions + file.deletions;
  const isTest = chapter === 'tests';
  const isDocs = chapter === 'docs';
  let score = 0;

  const pushFinding = (f: Omit<RiskFinding, 'id'>) => {
    findings.push({ id: findingCounter(), ...f });
    score += f.scoreImpact;
  };

  // Base complexity bump (modest, keeps docs/tests low)
  if (!isDocs && !isTest && file.language !== 'lock') {
    score += Math.min(14, Math.round(churn * 0.2 + file.hunks.length * 1.5));
  } else if (isTest) {
    score += Math.min(6, Math.round(churn * 0.08));
  }

  // 1. Breaking exported symbol removals / signature changes
  for (const rem of file.exportsRemoved) {
    pushFinding({
      category: 'breaking-export',
      severity: 'high',
      scoreImpact: 24,
      title: `Exported ${rem.kind} removed: ${rem.name}`,
      detail: `Public symbol \`${rem.name}\` was removed without a replacement declaration in the same file.`,
      filePath: file.path,
      line: rem.line,
      suggestion: `Search all callers of \`${rem.name}\` and confirm downstream packages/tests are migrated or re-exported.`,
    });
  }
  for (const mod of file.exportsModified) {
    const looksSigBreak =
      mod.kind === 'function' || mod.kind === 'class' || mod.kind === 'interface' || mod.kind === 'type';
    if (looksSigBreak) {
      pushFinding({
        category: 'breaking-export',
        severity: 'high',
        scoreImpact: 22,
        title: `Exported signature changed: ${mod.name}`,
        detail: `Changed from \`${mod.previousSignature ?? '?'}\` to \`${mod.signature}\`.`,
        filePath: file.path,
        line: mod.line,
        suggestion: `Verify all callers pass compatible arguments/types and note the breaking change if public.`,
      });
    }
  }

  // 2. Data / SQL migration risks
  if (file.language === 'sql') {
    const destructive = findLine(file, /\b(?:DROP\s+(?:TABLE|COLUMN|INDEX)|TRUNCATE|DELETE\s+FROM)\b/i);
    const alter = findLine(file, /\bALTER\s+TABLE\b/i);
    if (destructive) {
      pushFinding({
        category: 'data-migration',
        severity: 'critical',
        scoreImpact: 42,
        title: 'Destructive SQL operation in migration',
        detail: `Found \`${destructive.content.slice(0, 90)}\` — irreversible schema or data loss risk.`,
        filePath: file.path,
        line: destructive.line,
        suggestion: 'Ensure expand-and-contract rollout, backup verification, and a tested rollback script.',
      });
    } else if (alter) {
      pushFinding({
        category: 'data-migration',
        severity: 'high',
        scoreImpact: 32,
        title: 'Schema migration modifies existing table',
        detail: `Detected \`${alter.content.slice(0, 90)}\` — check table locking and default backfill behavior on large datasets.`,
        filePath: file.path,
        line: alter.line,
        suggestion: 'Confirm migration is online-safe/idempotent and backward-compatible with currently deployed code.',
      });
    } else {
      pushFinding({
        category: 'data-migration',
        severity: 'medium',
        scoreImpact: 20,
        title: 'Database migration added or modified',
        detail: 'Schema changes require deployment ordering and rollback verification.',
        filePath: file.path,
        line: file.hunks[0]?.newStart ?? 1,
        suggestion: 'Confirm migration applies cleanly on empty and production-sized snapshots.',
      });
    }
  }

  // 3. Auth / crypto / security-sensitive changes (skip docs & tests for low noise)
  if (!isDocs && !isTest) {
    const cryptoAuthLine = findLine(
      file,
      /\b(?:timingSafeEqual|createHmac|createCipher|createDecipher|jwt|oauth|verifyWebhookSignature|password|bcrypt|scrypt|argon2|rbac|permission|authorization|x-.*-signature)\b/i,
    );
    const dangerExec = findLine(
      file,
      /\b(?:eval\s*\(|new\s+Function\s*\(|dangerouslySetInnerHTML|\.innerHTML\s*=|execSync\s*\(|child_process)\b/,
    );
    const sqlInterp = findLine(
      file,
      /(?:SELECT|INSERT|UPDATE|DELETE).*\$\{[^}]+\}/i,
    );

    if (sqlInterp) {
      pushFinding({
        category: 'security-auth',
        severity: 'critical',
        scoreImpact: 40,
        title: 'Potential SQL interpolation detected',
        detail: `Added line interpolates a value inside a SQL-like query: \`${sqlInterp.content.slice(0, 90)}\`.`,
        filePath: file.path,
        line: sqlInterp.line,
        suggestion: 'Use parameterized query bindings instead of template string interpolation.',
      });
    }
    if (dangerExec) {
      pushFinding({
        category: 'security-auth',
        severity: 'high',
        scoreImpact: 28,
        title: 'Potentially unsafe dynamic execution / HTML sink',
        detail: `Matched \`${dangerExec.content.slice(0, 90)}\`.`,
        filePath: file.path,
        line: dangerExec.line,
        suggestion: 'Confirm inputs are strictly sanitized or prefer safe alternatives without dynamic code/HTML execution.',
      });
    }
    if (cryptoAuthLine) {
      pushFinding({
        category: 'security-auth',
        severity: 'medium',
        scoreImpact: 18,
        title: 'Auth / cryptographic logic touched',
        detail: `Sensitive security surface modified near \`${cryptoAuthLine.content.slice(0, 80)}\`.`,
        filePath: file.path,
        line: cryptoAuthLine.line,
        suggestion: 'Double-check constant-time comparisons, key absence handling, and failure status codes.',
      });
    }
  }

  // 4. Env / secret references
  if (file.language === 'env') {
    pushFinding({
      category: 'env-secret',
      severity: 'high',
      scoreImpact: 30,
      title: 'Environment file modified',
      detail: '`.env` changes may expose secrets or drift deployment configuration.',
      filePath: file.path,
      line: file.hunks[0]?.newStart ?? 1,
      suggestion: 'Confirm no real credentials were committed and update deployment secret stores.',
    });
  } else if (!isDocs && !isTest) {
    const envVarLine = findLine(file, /\bprocess\.env\.[A-Z0-9_]+\b|\bos\.environ\b|\bos\.Getenv\b|\bstd::env::var\b/);
    if (envVarLine) {
      pushFinding({
        category: 'env-secret',
        severity: 'medium',
        scoreImpact: 12,
        title: 'Runtime environment variable dependency',
        detail: `References environment configuration: \`${envVarLine.content.slice(0, 90)}\`.`,
        filePath: file.path,
        line: envVarLine.line,
        suggestion: 'Verify the variable is defined in staging/production and fails closed when unset.',
      });
    }
  }

  // 5. Debug logs / hygiene (skip docs & tests)
  if (!isDocs && !isTest && file.language !== 'lock') {
    const debugLine = findLine(file, /\b(?:console\.(?:log|debug)|debugger\b|fmt\.Println\s*\(|dbg!\s*\()/);
    if (debugLine) {
      pushFinding({
        category: 'debug-hygiene',
        severity: 'medium',
        scoreImpact: 16,
        title: 'Leftover debug logging or breakpoint',
        detail: `Added line contains \`${debugLine.content.slice(0, 90)}\`.`,
        filePath: file.path,
        line: debugLine.line,
        suggestion: 'Remove debug output or route it through a structured logger with proper redaction.',
      });
    }
    const todoLine = findLine(file, /\b(?:TODO|FIXME|HACK|XXX)\b/);
    if (todoLine) {
      pushFinding({
        category: 'debug-hygiene',
        severity: 'low',
        scoreImpact: 8,
        title: 'Added TODO / FIXME marker',
        detail: `Found \`${todoLine.content.slice(0, 90)}\`.`,
        filePath: file.path,
        line: todoLine.line,
        suggestion: 'Link a tracking issue or resolve before merging if critical.',
      });
    }
  }

  // 6. Swallowed errors
  if (!isDocs && !isTest) {
    const emptyCatch = findLine(
      file,
      /catch\s*(?:\([^)]*\))?\s*\{\s*\}|\.catch\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)|except[^:]*:\s*pass\b/,
    );
    if (emptyCatch) {
      pushFinding({
        category: 'swallowed-error',
        severity: 'high',
        scoreImpact: 24,
        title: 'Silently swallowed error handler',
        detail: `Empty catch/except detected: \`${emptyCatch.content.slice(0, 90)}\`.`,
        filePath: file.path,
        line: emptyCatch.line,
        suggestion: 'Log, rethrow, or explicitly document why ignoring this failure is safe.',
      });
    }
  }

  // 7. CI / Infra / Lockfiles
  if (file.language === 'github-workflow') {
    const broadPerm = findLine(file, /\bwrite-all\b|\bcontents:\s*write\b/);
    pushFinding({
      category: 'infra-lock',
      severity: broadPerm ? 'high' : 'medium',
      scoreImpact: broadPerm ? 26 : 14,
      title: broadPerm ? 'CI workflow requests elevated write permissions' : 'CI workflow modified',
      detail: broadPerm
        ? `Workflow line \`${broadPerm.content.slice(0, 80)}\` expands token scope.`
        : 'GitHub Actions workflow behavior or checks changed.',
      filePath: file.path,
      line: broadPerm?.line ?? (file.hunks[0]?.newStart ?? 1),
      suggestion: 'Verify least-privilege `permissions:` and confirm pinned action versions.',
    });
  } else if (file.language === 'lock') {
    pushFinding({
      category: 'infra-lock',
      severity: 'medium',
      scoreImpact: 14,
      title: 'Dependency lockfile changed',
      detail: `${churn} lockfile lines touched — review package upgrades for supply-chain risk.`,
      filePath: file.path,
      line: 1,
      suggestion: 'Skim package version diffs in `package.json` / manifest rather than reading every lock hash.',
    });
  } else if (file.language === 'dockerfile') {
    pushFinding({
      category: 'infra-lock',
      severity: 'medium',
      scoreImpact: 18,
      title: 'Container build definition changed',
      detail: 'Dockerfile changes can alter runtime user, exposed ports, or image footprint.',
      filePath: file.path,
      line: file.hunks[0]?.newStart ?? 1,
      suggestion: 'Confirm non-root user and minimal build context remain intact.',
    });
  }

  // 8. Missing companion test (specifically for changed core logic files)
  let missingCompanionTest = false;
  if (
    chapter === 'core' &&
    file.kind !== 'deleted' &&
    !file.isBinary &&
    file.additions >= 5 &&
    !coveredByTest
  ) {
    missingCompanionTest = true;
    pushFinding({
      category: 'missing-test',
      severity: 'high',
      scoreImpact: 24,
      title: 'Core logic changed without companion test update',
      detail: `\`${file.path}\` modified ${churn} lines (+${file.additions}/-${file.deletions}) with no test file importing or matching it in this diff.`,
      filePath: file.path,
      line: file.hunks[0]?.newStart ?? 1,
      suggestion: 'Add unit tests covering the happy path, boundary conditions, and error branches.',
    });
  }

  // 9. High-churn hotspot
  let isHotspot = false;
  if (
    !isDocs &&
    file.language !== 'lock' &&
    (churn >= 80 || file.hunks.length >= 4 || (totalChurn >= 120 && churn / totalChurn >= 0.3))
  ) {
    isHotspot = true;
    pushFinding({
      category: 'hotspot',
      severity: churn >= 150 ? 'high' : 'medium',
      scoreImpact: churn >= 150 ? 20 : 12,
      title: 'High-churn hotspot file',
      detail: `${churn} changed lines across ${file.hunks.length} hunk(s) (${Math.round((churn / Math.max(1, totalChurn)) * 100)}% of total churn).`,
      filePath: file.path,
      line: file.hunks[0]?.newStart ?? 1,
      suggestion: 'Slow down and inspect each hunk independently; watch for subtle regressions.',
    });
  }

  let riskScore = Math.max(0, Math.min(100, Math.round(score)));
  // Ensure critical/high findings are never diluted below their severity band
  if (findings.some((f) => f.severity === 'critical')) {
    riskScore = Math.max(riskScore, 76);
  } else if (findings.some((f) => f.severity === 'high')) {
    riskScore = Math.max(riskScore, 50);
  }
  return { findings, isHotspot, missingCompanionTest, riskScore };
}

function estimateFileMinutes(file: FileDiff, chapter: ChapterId, riskScore: number, findings: RiskFinding[]): number {
  if (file.isBinary) return 0.5;
  if (file.language === 'lock') return 0.5;

  const churn = file.additions + file.deletions;
  const weightMap: Record<ChapterId, number> = {
    data: 0.085,
    core: 0.075,
    interface: 0.065,
    ui: 0.048,
    tests: 0.032,
    config: 0.05,
    docs: 0.02,
  };
  const base = 0.35;
  const lineCost = churn * weightMap[chapter];
  const hunkCost = file.hunks.length * 0.4;
  const riskBonus =
    (riskScore >= 75 ? 2.8 : riskScore >= 50 ? 1.5 : riskScore >= 25 ? 0.6 : 0) +
    (findings.some((f) => f.category === 'breaking-export') ? 1.1 : 0) +
    (findings.some((f) => f.category === 'data-migration') ? 1.0 : 0);

  return Math.max(0.5, Math.round((base + lineCost + hunkCost + riskBonus) * 10) / 10);
}

function buildNarrativeNote(fa: {
  file: FileDiff;
  chapter: ChapterId;
  missingCompanionTest: boolean;
  findings: RiskFinding[];
}): string {
  const { file, findings } = fa;
  const parts: string[] = [];
  if (file.kind === 'added') parts.push('New file');
  else if (file.kind === 'deleted') parts.push('Deleted file');
  else if (file.kind === 'renamed') parts.push(`Renamed from ${file.oldPath}`);

  if (file.sqlTables.length > 0 && file.language === 'sql') {
    parts.push(`touches table(s): ${file.sqlTables.join(', ')}`);
  }
  if (file.exportsModified.length > 0) {
    parts.push(`updates signature: ${file.exportsModified.map((e) => e.name).join(', ')}`);
  } else if (file.exportsRemoved.length > 0) {
    parts.push(`removes export: ${file.exportsRemoved.map((e) => e.name).join(', ')}`);
  } else if (file.exportsAdded.length > 0) {
    parts.push(`exports ${file.exportsAdded.slice(0, 2).map((e) => e.name).join(', ')}`);
  }
  if (fa.missingCompanionTest) {
    parts.push('no companion test in diff');
  }
  const hasDebug = findings.some((f) => f.category === 'debug-hygiene');
  if (hasDebug) parts.push('contains debug/TODO marker');

  if (parts.length === 0) {
    return `${file.hunks.length} hunk(s), +${file.additions}/-${file.deletions} lines`;
  }
  return parts.join(' · ');
}

function buildImpactGraph(
  orderedFiles: FileAnalysis[],
  edges: GraphEdge[],
): ImpactGraph {
  const presentChapters = CHAPTER_ORDER.filter((chId) =>
    orderedFiles.some((f) => f.chapter === chId),
  );

  const colWidth = 196;
  const padX = 24;
  const padTop = 36;
  const rowGap = 78;
  const nodeW = 164;
  const nodeH = 48;

  const grouped = new Map<ChapterId, FileAnalysis[]>();
  for (const chId of presentChapters) {
    grouped.set(chId, orderedFiles.filter((f) => f.chapter === chId));
  }

  let maxRows = 1;
  for (const list of grouped.values()) {
    if (list.length > maxRows) maxRows = list.length;
  }

  const width = Math.max(520, padX * 2 + presentChapters.length * colWidth - (colWidth - nodeW));
  const height = Math.max(210, padTop + maxRows * rowGap + 24);

  const nodes: GraphNode[] = [];
  presentChapters.forEach((chId, colIdx) => {
    const list = grouped.get(chId) ?? [];
    const totalColHeight = (list.length - 1) * rowGap + nodeH;
    const startY = Math.max(padTop, Math.round((height - totalColHeight) / 2));
    const x = padX + colIdx * colWidth;

    list.forEach((fa, rowIdx) => {
      const base = path.posix.basename(fa.file.path.replace(/\\/g, '/'));
      const label = base.length > 21 ? `${base.slice(0, 19)}…` : base;
      nodes.push({
        id: fa.file.id,
        path: fa.file.path,
        label,
        chapter: fa.chapter,
        riskScore: fa.riskScore,
        riskLevel: fa.riskLevel,
        additions: fa.file.additions,
        deletions: fa.file.deletions,
        orderIndex: fa.orderIndex,
        x,
        y: startY + rowIdx * rowGap,
      });
    });
  });

  return { width, height, nodes, edges };
}

function buildChecklist(
  findings: RiskFinding[],
  chapters: Chapter[],
): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const seen = new Set<string>();
  let idx = 1;

  const add = (item: Omit<ChecklistItem, 'id' | 'done'>) => {
    const key = `${item.category}:${item.filePath ?? ''}:${item.text}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ id: `chk-${idx++}`, ...item, done: false });
  };

  // Prioritize critical/high findings first
  for (const f of findings) {
    if (f.severity === 'critical' || f.severity === 'high') {
      add({
        text: `${f.title}${f.filePath ? ` (${path.posix.basename(f.filePath)})` : ''} — ${f.suggestion}`,
        priority: 'must',
        category: f.category,
        filePath: f.filePath,
      });
    }
  }

  // Medium findings
  for (const f of findings) {
    if (f.severity === 'medium') {
      add({
        text: `${f.title}${f.filePath ? ` (${path.posix.basename(f.filePath)})` : ''} — ${f.suggestion}`,
        priority: 'should',
        category: f.category,
        filePath: f.filePath,
      });
    }
  }

  // Structural chapter checks
  const hasTests = chapters.some((c) => c.id === 'tests');
  const hasDocs = chapters.some((c) => c.id === 'docs');
  if (hasTests) {
    add({
      text: 'Verify new/updated test assertions actually fail against the old behavior.',
      priority: 'should',
      category: 'tests',
      filePath: null,
    });
  }
  if (hasDocs) {
    add({
      text: 'Confirm README/docs examples match any changed function signatures or API responses.',
      priority: 'nice',
      category: 'docs',
      filePath: null,
    });
  }
  add({
    text: 'Check final PR scope matches intent with no unrelated refactors or leftover debug files.',
    priority: 'nice',
    category: 'hygiene',
    filePath: null,
  });

  return items;
}

export function buildStoryboard(
  files: FileDiff[],
  options: { title: string; sourceLabel: string; generatedAt?: string },
): StoryboardReport {
  const generatedAt = options.generatedAt ?? new Date().toISOString();
  const chapterMap = new Map<string, ChapterId>();
  for (const f of files) {
    chapterMap.set(f.id, classifyChapter(f));
  }

  const totalAdditions = files.reduce((s, f) => s + f.additions, 0);
  const totalDeletions = files.reduce((s, f) => s + f.deletions, 0);
  const totalChurn = totalAdditions + totalDeletions;
  const totalHunks = files.reduce((s, f) => s + f.hunks.length, 0);
  const binaryFiles = files.filter((f) => f.isBinary).length;
  const renamedFiles = files.filter((f) => f.kind === 'renamed').length;

  const { dependsOn, dependedBy, edges } = findDependencies(files, chapterMap);
  const testCoveredIds = new Set(
    edges.filter((e) => e.kind === 'test-covers').map((e) => e.to),
  );

  let findingIdx = 1;
  const nextFindingId = () => `rf-${findingIdx++}`;

  const allAnalyses: FileAnalysis[] = [];
  const chapters: Chapter[] = [];
  let orderCounter = 1;

  for (const def of CHAPTER_DEFS) {
    const chFiles = files.filter((f) => chapterMap.get(f.id) === def.id);
    if (chFiles.length === 0) continue;

    const ordered = topologicalOrderWithinChapter(chFiles, dependsOn);
    const analyses: FileAnalysis[] = ordered.map((file) => {
      const covered = testCoveredIds.has(file.id);
      const { findings, isHotspot, missingCompanionTest, riskScore } = analyzeFileRisks(
        file,
        def.id,
        totalChurn,
        covered,
        nextFindingId,
      );
      const riskLevel = scoreToRiskLevel(riskScore);
      const reviewMinutes = estimateFileMinutes(file, def.id, riskScore, findings);
      const fa: FileAnalysis = {
        file,
        chapter: def.id,
        riskScore,
        riskLevel,
        reviewMinutes,
        findings,
        isHotspot,
        missingCompanionTest,
        narrativeNote: buildNarrativeNote({ file, chapter: def.id, missingCompanionTest, findings }),
        orderIndex: orderCounter++,
        dependsOn: Array.from(dependsOn.get(file.id) ?? []),
        dependedBy: Array.from(dependedBy.get(file.id) ?? []),
      };
      allAnalyses.push(fa);
      return fa;
    });

    const chAdditions = analyses.reduce((s, a) => s + a.file.additions, 0);
    const chDeletions = analyses.reduce((s, a) => s + a.file.deletions, 0);
    const chMaxRisk = Math.max(0, ...analyses.map((a) => a.riskScore));
    const chMinutes = Math.max(1, Math.round(analyses.reduce((s, a) => s + a.reviewMinutes, 0)));

    chapters.push({
      id: def.id,
      index: chapters.length + 1,
      code: `CH-0${chapters.length + 1}`,
      title: def.title,
      subtitle: def.subtitle,
      why: def.why,
      files: analyses,
      additions: chAdditions,
      deletions: chDeletions,
      riskScore: chMaxRisk,
      riskLevel: scoreToRiskLevel(chMaxRisk),
      reviewMinutes: chMinutes,
    });
  }

  // PR-level findings
  const prFindings: RiskFinding[] = [];
  if (totalChurn >= 800 || files.length >= 20) {
    prFindings.push({
      id: nextFindingId(),
      category: 'pr-size',
      severity: 'critical',
      scoreImpact: 24,
      title: 'Giant PR fatigue warning',
      detail: `${files.length} files and ${totalChurn} changed lines exceed comfortable single-pass review limits.`,
      filePath: null,
      line: null,
      suggestion: 'Consider splitting into stacked PRs (schema → core → UI) to keep review accuracy high.',
    });
  } else if (totalChurn >= 400 || files.length >= 12) {
    prFindings.push({
      id: nextFindingId(),
      category: 'pr-size',
      severity: 'medium',
      scoreImpact: 12,
      title: 'Large PR scope',
      detail: `${files.length} files and ${totalChurn} changed lines — review chapter by chapter instead of all at once.`,
      filePath: null,
      line: null,
      suggestion: 'Follow the guided story order and pause after Core Logic before reviewing tests.',
    });
  }

  const severityRank: Record<RiskLevel, number> = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1,
  };

  const allFindings = [
    ...prFindings,
    ...allAnalyses.flatMap((a) => a.findings),
  ].sort((a, b) => {
    const sDiff = severityRank[b.severity] - severityRank[a.severity];
    if (sDiff !== 0) return sDiff;
    return b.scoreImpact - a.scoreImpact;
  });

  // Overall PR risk score
  const sortedFileScores = allAnalyses.map((a) => a.riskScore).sort((a, b) => b - a);
  const maxFileScore = sortedFileScores[0] ?? 0;
  const top3 = sortedFileScores.slice(0, 3);
  const avgTop3 = top3.length > 0 ? top3.reduce((s, n) => s + n, 0) / top3.length : 0;
  const prLevelBonus = prFindings.reduce((s, f) => s + f.scoreImpact, 0);
  const missingTestBonus = allAnalyses.filter((a) => a.missingCompanionTest).length * 4;
  let overallRiskScore = Math.max(
    0,
    Math.min(100, Math.round(maxFileScore * 0.58 + avgTop3 * 0.32 + prLevelBonus * 0.5 + missingTestBonus)),
  );
  if (allFindings.some((f) => f.severity === 'critical')) {
    overallRiskScore = Math.max(overallRiskScore, 75);
  } else if (allFindings.filter((f) => f.severity === 'high').length >= 2 || maxFileScore >= 60) {
    overallRiskScore = Math.max(overallRiskScore, 52);
  }
  const overallRiskLevel = scoreToRiskLevel(overallRiskScore);

  const rawMinutes = allAnalyses.reduce((s, a) => s + a.reviewMinutes, 0);
  const estimatedMinutes = files.length === 0 ? 0 : Math.max(1, Math.round(rawMinutes));

  const prSizeLabel =
    totalChurn >= 800 ? 'XL'
      : totalChurn >= 400 ? 'L'
        : totalChurn >= 180 ? 'M'
          : totalChurn >= 60 ? 'S'
            : 'XS';

  const graph = buildImpactGraph(allAnalyses, edges);
  const checklist = buildChecklist(allFindings, chapters);

  const highlights: string[] = [];
  const breakingCount = allFindings.filter((f) => f.category === 'breaking-export').length;
  const missingTestCount = allAnalyses.filter((a) => a.missingCompanionTest).length;
  const debugCount = allFindings.filter((f) => f.category === 'debug-hygiene').length;
  const migrationCount = allAnalyses.filter((a) => a.file.language === 'sql').length;

  if (migrationCount > 0) highlights.push(`${migrationCount} schema migration file(s)`);
  if (breakingCount > 0) highlights.push(`${breakingCount} breaking export change(s)`);
  if (missingTestCount > 0) highlights.push(`${missingTestCount} core file(s) missing tests`);
  if (debugCount > 0) highlights.push(`${debugCount} debug/TODO hygiene flag(s)`);
  if (highlights.length === 0 && files.length > 0) {
    highlights.push('Clean diff with no critical risk signals');
  }

  const summary =
    files.length === 0
      ? 'No diff changes found to build a PR storyboard.'
      : `Ordered ${files.length} changed file(s) (+${totalAdditions}/-${totalDeletions}) into ${chapters.length} logical chapter(s) with an estimated ${estimatedMinutes} min review time and ${overallRiskLevel.toUpperCase()} (${overallRiskScore}/100) risk score.`;

  return {
    meta: {
      title: options.title,
      sourceLabel: options.sourceLabel,
      generatedAt,
      toolVersion: TOOL_VERSION,
      totalFiles: files.length,
      totalAdditions,
      totalDeletions,
      totalHunks,
      binaryFiles,
      renamedFiles,
      estimatedMinutes,
      overallRiskScore,
      overallRiskLevel,
      prSizeLabel,
    },
    chapters,
    files: allAnalyses,
    findings: allFindings,
    graph,
    checklist,
    summary,
    highlights,
  };
}
