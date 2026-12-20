import type {
  ChangeKind,
  DiffHunk,
  DiffLine,
  ExportChange,
  FileDiff,
  ImportRef,
  SymbolChange,
  SymbolKind,
} from './types.js';

const HUNK_HEADER_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;
const DIFF_GIT_RE = /^diff --git (.+)$/;

function unquoteGitPath(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\')
      .replace(/\\t/g, '\t')
      .replace(/\\n/g, '\n');
  }
  return trimmed;
}

function stripDiffPrefix(raw: string): string {
  const unquoted = unquoteGitPath(raw.split('\t')[0] ?? raw);
  if (unquoted === '/dev/null') return unquoted;
  if (unquoted.startsWith('a/') || unquoted.startsWith('b/')) {
    return unquoted.slice(2);
  }
  return unquoted;
}

function parseDiffGitPaths(rest: string): { oldPath: string; newPath: string } {
  const trimmed = rest.trim();
  if (trimmed.startsWith('"')) {
    const match = trimmed.match(/^"((?:\\.|[^"\\])*)"\s+"((?:\\.|[^"\\])*)"$/);
    if (match) {
      return {
        oldPath: stripDiffPrefix(`"${match[1]}"`),
        newPath: stripDiffPrefix(`"${match[2]}"`),
      };
    }
    const firstQuoted = trimmed.match(/^"((?:\\.|[^"\\])*)"\s+(.+)$/);
    if (firstQuoted) {
      return {
        oldPath: stripDiffPrefix(`"${firstQuoted[1]}"`),
        newPath: stripDiffPrefix(firstQuoted[2]),
      };
    }
  }
  // Common git diff layout: a/<path> b/<path>
  const abMatch = trimmed.match(/^a\/(.+?)\s+b\/(.+)$/);
  if (abMatch) {
    return {
      oldPath: abMatch[1],
      newPath: abMatch[2],
    };
  }
  const parts = trimmed.split(/\s+/);
  const oldPath = stripDiffPrefix(parts[0] ?? '');
  const newPath = stripDiffPrefix(parts[1] ?? oldPath);
  return { oldPath, newPath };
}

export function detectLanguage(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();
  const base = normalized.split('/').pop() ?? normalized;

  if (normalized.includes('.github/workflows/') && (base.endsWith('.yml') || base.endsWith('.yaml'))) {
    return 'github-workflow';
  }
  if (base === 'dockerfile' || base.startsWith('dockerfile.')) return 'dockerfile';
  if (base === '.env' || base.startsWith('.env.')) return 'env';
  if (
    base === 'package-lock.json' ||
    base === 'pnpm-lock.yaml' ||
    base === 'yarn.lock' ||
    base === 'cargo.lock' ||
    base === 'poetry.lock' ||
    base === 'go.sum'
  ) {
    return 'lock';
  }
  if (base.endsWith('.d.ts')) return 'ts';

  const dot = base.lastIndexOf('.');
  if (dot === -1) return 'text';
  const ext = base.slice(dot + 1);
  const map: Record<string, string> = {
    ts: 'ts',
    mts: 'ts',
    cts: 'ts',
    tsx: 'tsx',
    js: 'js',
    mjs: 'js',
    cjs: 'js',
    jsx: 'jsx',
    py: 'py',
    pyi: 'py',
    go: 'go',
    rs: 'rs',
    sql: 'sql',
    prisma: 'sql',
    yml: 'yaml',
    yaml: 'yaml',
    json: 'json',
    toml: 'toml',
    md: 'md',
    mdx: 'md',
    css: 'css',
    scss: 'css',
    html: 'html',
    htm: 'html',
    svg: 'svg',
    sh: 'sh',
    bash: 'sh',
    zsh: 'sh',
    ps1: 'sh',
    vue: 'vue',
    svelte: 'svelte',
    graphql: 'graphql',
    gql: 'graphql',
    proto: 'proto',
  };
  return map[ext] ?? ext;
}

function makeFileId(filePath: string, index: number): string {
  const slug = filePath
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `f-${index + 1}-${slug || 'file'}`;
}

interface RawParsedSymbol {
  name: string;
  kind: SymbolKind;
  exported: boolean;
  signature: string;
  line: number;
}

function normalizeSignature(sig: string): string {
  return sig.trim().replace(/\s+/g, ' ').replace(/[{;]\s*$/, '').trim();
}

function classifyImport(raw: string, language: string): 'local' | 'package' | 'std' {
  if (raw.startsWith('.') || raw.startsWith('/')) return 'local';
  if (raw.startsWith('@/') || raw.startsWith('~/')) return 'local';
  if (language === 'py' && (raw.startsWith('.') || raw.startsWith('app.') || raw.startsWith('src.'))) {
    return 'local';
  }
  if (language === 'rs' && (raw.startsWith('crate::') || raw.startsWith('super::') || raw.startsWith('self::'))) {
    return 'local';
  }
  const nodeStd = new Set([
    'fs', 'path', 'url', 'os', 'crypto', 'http', 'https', 'stream', 'util', 'events',
    'child_process', 'assert', 'buffer', 'zlib', 'net', 'tls', 'readline', 'timers',
  ]);
  if (raw.startsWith('node:') || nodeStd.has(raw)) return 'std';
  if (language === 'py' && ['os', 'sys', 're', 'json', 'math', 'typing', 'pathlib', 'datetime', 'hashlib', 'hmac'].includes(raw.split('.')[0])) {
    return 'std';
  }
  if (language === 'go' && !raw.includes('.')) return 'std';
  return 'package';
}

function extractLineSymbolsAndImports(
  content: string,
  language: string,
  lineNum: number,
  isAddition: boolean,
): { symbols: RawParsedSymbol[]; imports: ImportRef[]; sqlTables: string[] } {
  const symbols: RawParsedSymbol[] = [];
  const imports: ImportRef[] = [];
  const sqlTables: string[] = [];
  const trimmed = content.trim();

  if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('# ')) {
    // Still capture SQL table refs inside comments? No, skip pure comments.
    return { symbols, imports, sqlTables };
  }

  // TS / JS / TSX / JSX
  if (language === 'ts' || language === 'tsx' || language === 'js' || language === 'jsx' || language === 'vue' || language === 'svelte') {
    const impMatch = trimmed.match(/^(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/);
    if (impMatch && isAddition) {
      imports.push({ raw: impMatch[1], kind: classifyImport(impMatch[1], language), line: lineNum });
    } else if (isAddition) {
      const reqMatch = trimmed.match(/require\(\s*['"]([^'"]+)['"]\s*\)/);
      if (reqMatch) {
        imports.push({ raw: reqMatch[1], kind: classifyImport(reqMatch[1], language), line: lineNum });
      }
    }

    const expFn = trimmed.match(/^export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)\s*(<[^>]*>)?\s*\([^)]*\)(?:\s*:\s*[^{;]+)?/);
    if (expFn) {
      symbols.push({
        name: expFn[1],
        kind: 'function',
        exported: true,
        signature: normalizeSignature(trimmed),
        line: lineNum,
      });
    } else {
      const expType = trimmed.match(/^export\s+(?:declare\s+)?(class|interface|type|enum|const|let)\s+([A-Za-z_$][\w$]*)\b/);
      if (expType) {
        const kw = expType[1] as SymbolKind;
        symbols.push({
          name: expType[2],
          kind: kw === 'const' || (kw as string) === 'let' ? 'const' : kw,
          exported: true,
          signature: normalizeSignature(trimmed),
          line: lineNum,
        });
      } else {
        const localFn = trimmed.match(/^(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)\s*\(/);
        if (localFn) {
          symbols.push({ name: localFn[1], kind: 'function', exported: false, signature: normalizeSignature(trimmed), line: lineNum });
        }
        const localCls = trimmed.match(/^class\s+([A-Za-z_$][\w$]*)\b/);
        if (localCls) {
          symbols.push({ name: localCls[1], kind: 'class', exported: false, signature: normalizeSignature(trimmed), line: lineNum });
        }
      }
    }

    // Route handler patterns
    const routeMatch = trimmed.match(/\b(?:app|router|server|fastify|hono)\.(get|post|put|patch|delete|use)\s*\(\s*['"]([^'"]+)['"]/i);
    if (routeMatch) {
      symbols.push({
        name: `${routeMatch[1].toUpperCase()} ${routeMatch[2]}`,
        kind: 'route',
        exported: true,
        signature: normalizeSignature(trimmed),
        line: lineNum,
      });
    }

    // SQL table references inside query strings
    const sqlRef = trimmed.match(/\b(?:FROM|INTO|UPDATE|JOIN|TABLE)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:public\.)?"?([a-z][a-z0-9_]{2,})"?/i);
    if (sqlRef && /(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)/i.test(trimmed)) {
      sqlTables.push(sqlRef[1].toLowerCase());
    }
  }

  // Python
  if (language === 'py') {
    if (isAddition) {
      const pyFrom = trimmed.match(/^from\s+(\.{0,3}[\w.]*)\s+import\s+/);
      if (pyFrom) {
        imports.push({ raw: pyFrom[1], kind: classifyImport(pyFrom[1], 'py'), line: lineNum });
      } else {
        const pyImp = trimmed.match(/^import\s+([\w.]+)/);
        if (pyImp) {
          imports.push({ raw: pyImp[1], kind: classifyImport(pyImp[1], 'py'), line: lineNum });
        }
      }
    }
    const pyDef = trimmed.match(/^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\([^)]*\)(?:\s*->\s*[^:]+)?/);
    if (pyDef) {
      const isTopLevel = !/^\s/.test(content);
      const exported = isTopLevel && !pyDef[1].startsWith('_');
      symbols.push({ name: pyDef[1], kind: 'function', exported, signature: normalizeSignature(trimmed), line: lineNum });
    }
    const pyCls = trimmed.match(/^class\s+([A-Za-z_]\w*)\b/);
    if (pyCls) {
      const isTopLevel = !/^\s/.test(content);
      symbols.push({ name: pyCls[1], kind: 'class', exported: isTopLevel && !pyCls[1].startsWith('_'), signature: normalizeSignature(trimmed), line: lineNum });
    }
    const pyRoute = trimmed.match(/^@(?:app|router|bp)\.(get|post|put|patch|delete|route)\(\s*['"]([^'"]+)['"]/i);
    if (pyRoute) {
      symbols.push({ name: `${pyRoute[1].toUpperCase()} ${pyRoute[2]}`, kind: 'route', exported: true, signature: normalizeSignature(trimmed), line: lineNum });
    }
  }

  // Go
  if (language === 'go') {
    if (isAddition) {
      const goImp = trimmed.match(/^(?:import\s+)?(?:\w+\s+)?"([^"]+)"$/);
      if (goImp && (trimmed.startsWith('import') || goImp[1].includes('/') || goImp[1].includes('.'))) {
        imports.push({ raw: goImp[1], kind: classifyImport(goImp[1], 'go'), line: lineNum });
      }
    }
    const goFn = trimmed.match(/^func\s+(?:\([^)]+\)\s+)?([A-Za-z_]\w*)\s*\([^)]*\)[^{]*/);
    if (goFn) {
      const exported = /^[A-Z]/.test(goFn[1]);
      symbols.push({ name: goFn[1], kind: 'function', exported, signature: normalizeSignature(trimmed), line: lineNum });
    }
    const goType = trimmed.match(/^type\s+([A-Za-z_]\w*)\s+(struct|interface)\b/);
    if (goType) {
      symbols.push({ name: goType[1], kind: goType[2] === 'interface' ? 'interface' : 'type', exported: /^[A-Z]/.test(goType[1]), signature: normalizeSignature(trimmed), line: lineNum });
    }
  }

  // Rust
  if (language === 'rs') {
    if (isAddition) {
      const rsUse = trimmed.match(/^(?:pub\s+)?use\s+([^;]+);/);
      if (rsUse) {
        imports.push({ raw: rsUse[1].trim(), kind: classifyImport(rsUse[1].trim(), 'rs'), line: lineNum });
      }
    }
    const rsFn = trimmed.match(/^(pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)\s*(?:<[^>]*>)?\s*\([^)]*\)(?:\s*->\s*[^{]+)?/);
    if (rsFn) {
      symbols.push({ name: rsFn[2], kind: 'function', exported: Boolean(rsFn[1]), signature: normalizeSignature(trimmed), line: lineNum });
    }
    const rsType = trimmed.match(/^(pub(?:\([^)]*\))?\s+)?(struct|enum|trait)\s+([A-Za-z_]\w*)\b/);
    if (rsType) {
      const kind = rsType[2] === 'enum' ? 'enum' : rsType[2] === 'trait' ? 'interface' : 'type';
      symbols.push({ name: rsType[3], kind, exported: Boolean(rsType[1]), signature: normalizeSignature(trimmed), line: lineNum });
    }
  }

  // SQL
  if (language === 'sql') {
    const ddl = trimmed.match(/^(CREATE|ALTER|DROP)\s+(TABLE|INDEX|VIEW|POLICY|TYPE)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:CONCURRENTLY\s+)?(?:public\.)?"?([A-Za-z_][\w.]*)"?/i);
    if (ddl) {
      const op = ddl[1].toUpperCase();
      const obj = ddl[2].toUpperCase();
      const name = ddl[3];
      symbols.push({ name: `${op} ${obj} ${name}`, kind: 'sql', exported: true, signature: normalizeSignature(trimmed), line: lineNum });
      if (obj === 'TABLE') {
        sqlTables.push(name.toLowerCase());
      }
    }
    const colOp = trimmed.match(/^(?:ALTER\s+TABLE\s+\S+\s+)?(ADD|DROP)\s+COLUMN\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?"?([A-Za-z_]\w*)"?/i);
    if (colOp && !ddl) {
      symbols.push({ name: `${colOp[1].toUpperCase()} COLUMN ${colOp[2]}`, kind: 'sql', exported: true, signature: normalizeSignature(trimmed), line: lineNum });
    }
  }

  // YAML / GitHub workflows
  if (language === 'yaml' || language === 'github-workflow') {
    const keyMatch = content.match(/^([A-Za-z_][\w-]*):(?:\s|$)/);
    if (keyMatch) {
      symbols.push({ name: keyMatch[1], kind: 'key', exported: false, signature: normalizeSignature(trimmed), line: lineNum });
    }
  }

  return { symbols, imports, sqlTables };
}

function finalizeFileSemantics(file: FileDiff): void {
  const addedSymbols = new Map<string, RawParsedSymbol>();
  const removedSymbols = new Map<string, RawParsedSymbol>();
  const importSeen = new Set<string>();
  const tableSeen = new Set<string>();

  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.kind !== 'add' && line.kind !== 'delete') continue;
      const isAdd = line.kind === 'add';
      const lineNum = isAdd ? (line.newLine ?? hunk.newStart) : (line.oldLine ?? hunk.oldStart);
      const extracted = extractLineSymbolsAndImports(line.content, file.language, lineNum, isAdd);

      for (const imp of extracted.imports) {
        if (!importSeen.has(imp.raw)) {
          importSeen.add(imp.raw);
          file.imports.push(imp);
        }
      }
      for (const tbl of extracted.sqlTables) {
        if (!tableSeen.has(tbl)) {
          tableSeen.add(tbl);
          file.sqlTables.push(tbl);
        }
      }
      for (const sym of extracted.symbols) {
        const key = `${sym.kind}:${sym.name}`;
        if (isAdd) {
          if (!addedSymbols.has(key)) addedSymbols.set(key, sym);
        } else {
          if (!removedSymbols.has(key)) removedSymbols.set(key, sym);
        }
      }
    }
  }

  const allKeys = new Set([...addedSymbols.keys(), ...removedSymbols.keys()]);
  for (const key of allKeys) {
    const addSym = addedSymbols.get(key);
    const remSym = removedSymbols.get(key);

    if (addSym && remSym) {
      const sigChanged = addSym.signature !== remSym.signature;
      const symbolChange: SymbolChange = {
        name: addSym.name,
        kind: addSym.kind,
        change: 'modified',
        exported: addSym.exported || remSym.exported,
        signature: addSym.signature,
        previousSignature: remSym.signature,
        line: addSym.line,
      };
      file.symbols.push(symbolChange);
      if ((addSym.exported || remSym.exported) && sigChanged && addSym.kind !== 'sql' && addSym.kind !== 'route') {
        const exp: ExportChange = {
          name: addSym.name,
          kind: addSym.kind,
          change: 'modified',
          signature: addSym.signature,
          previousSignature: remSym.signature,
          line: addSym.line,
        };
        file.exportsModified.push(exp);
      }
    } else if (addSym) {
      file.symbols.push({
        name: addSym.name,
        kind: addSym.kind,
        change: 'added',
        exported: addSym.exported,
        signature: addSym.signature,
        line: addSym.line,
      });
      if (addSym.exported && addSym.kind !== 'sql' && addSym.kind !== 'route') {
        file.exportsAdded.push({
          name: addSym.name,
          kind: addSym.kind,
          change: 'added',
          signature: addSym.signature,
          line: addSym.line,
        });
      }
    } else if (remSym) {
      file.symbols.push({
        name: remSym.name,
        kind: remSym.kind,
        change: 'removed',
        exported: remSym.exported,
        signature: remSym.signature,
        line: remSym.line,
      });
      if (remSym.exported && remSym.kind !== 'sql' && remSym.kind !== 'route') {
        file.exportsRemoved.push({
          name: remSym.name,
          kind: remSym.kind,
          change: 'removed',
          signature: remSym.signature,
          line: remSym.line,
        });
      }
    }
  }

  // Also detect SQL table references on context lines for migration-feeds linking
  if (file.language !== 'sql') {
    for (const hunk of file.hunks) {
      for (const line of hunk.lines) {
        if (line.kind !== 'context') continue;
        const sqlRef = line.content.match(/\b(?:FROM|INTO|UPDATE|JOIN|TABLE)\s+(?:public\.)?"?([a-z][a-z0-9_]{2,})"?/i);
        if (sqlRef && /(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)/i.test(line.content)) {
          const tbl = sqlRef[1].toLowerCase();
          if (!tableSeen.has(tbl)) {
            tableSeen.add(tbl);
            file.sqlTables.push(tbl);
          }
        }
      }
    }
  }
}

export function parseUnifiedDiff(input: string): FileDiff[] {
  const text = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = text.split('\n');
  const files: FileDiff[] = [];

  let current: FileDiff | null = null;
  let currentHunk: DiffHunk | null = null;
  let oldLineCursor = 0;
  let newLineCursor = 0;
  let pendingOldPath: string | null = null;
  let seenMinusHeader = false;

  const commitFile = () => {
    if (!current) return;
    if (!current.path && current.oldPath) current.path = current.oldPath;
    if (!current.path) {
      current = null;
      currentHunk = null;
      return;
    }
    if (current.oldPath && current.oldPath === current.path && current.kind === 'modified') {
      current.oldPath = null;
    }
    current.language = detectLanguage(current.path);
    current.id = makeFileId(current.path, files.length);
    finalizeFileSemantics(current);
    files.push(current);
    current = null;
    currentHunk = null;
    pendingOldPath = null;
    seenMinusHeader = false;
  };

  const createEmptyFile = (path: string, oldPath: string | null = null, kind: ChangeKind = 'modified'): FileDiff => ({
    id: '',
    path,
    oldPath,
    kind,
    isBinary: false,
    language: 'text',
    additions: 0,
    deletions: 0,
    hunks: [],
    symbols: [],
    imports: [],
    exportsAdded: [],
    exportsRemoved: [],
    exportsModified: [],
    sqlTables: [],
    rawHeaders: [],
  });

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // New git diff section
    const gitMatch = line.match(DIFF_GIT_RE);
    if (gitMatch) {
      commitFile();
      const { oldPath, newPath } = parseDiffGitPaths(gitMatch[1]);
      current = createEmptyFile(newPath, oldPath !== newPath ? oldPath : null, 'modified');
      current.rawHeaders.push(line);
      continue;
    }

    // Standalone unified diff starting with "--- " (no diff --git header)
    if (line.startsWith('--- ') && (!current || currentHunk !== null || seenMinusHeader)) {
      const nextLine = lines[i + 1] ?? '';
      if (nextLine.startsWith('+++ ')) {
        // Distinguish header "--- " from a deleted line starting with "-- "
        const oldCandidate = stripDiffPrefix(line.slice(4));
        const newCandidate = stripDiffPrefix(nextLine.slice(4));
        const looksLikeFileHeader = !currentHunk || lines[i + 2]?.startsWith('@@ ') || line.startsWith('--- a/') || line.startsWith('--- /dev/null');
        if (looksLikeFileHeader) {
          commitFile();
          const kind: ChangeKind =
            oldCandidate === '/dev/null'
              ? 'added'
              : newCandidate === '/dev/null'
                ? 'deleted'
                : 'modified';
          const resolvedPath = newCandidate === '/dev/null' ? oldCandidate : newCandidate;
          current = createEmptyFile(
            resolvedPath,
            oldCandidate !== '/dev/null' && oldCandidate !== resolvedPath ? oldCandidate : null,
            kind,
          );
          current.rawHeaders.push(line, nextLine);
          seenMinusHeader = true;
          i++;
          continue;
        }
      }
    }

    if (!current) {
      // Ignore git format-patch preamble until diff starts
      continue;
    }

    // Inside file metadata header (before first hunk)
    if (!currentHunk) {
      if (line.startsWith('new file mode ')) {
        current.kind = 'added';
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('deleted file mode ')) {
        current.kind = 'deleted';
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('rename from ')) {
        current.kind = 'renamed';
        current.oldPath = unquoteGitPath(line.slice('rename from '.length));
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('rename to ')) {
        current.kind = 'renamed';
        current.path = unquoteGitPath(line.slice('rename to '.length));
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('copy from ')) {
        current.kind = 'copied';
        current.oldPath = unquoteGitPath(line.slice('copy from '.length));
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('copy to ')) {
        current.kind = 'copied';
        current.path = unquoteGitPath(line.slice('copy to '.length));
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('similarity index ') || line.startsWith('dissimilarity index ') || line.startsWith('index ') || line.startsWith('old mode ') || line.startsWith('new mode ')) {
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('Binary files ') && line.endsWith(' differ')) {
        current.isBinary = true;
        current.rawHeaders.push(line);
        continue;
      }
      if (line === 'GIT binary patch') {
        current.isBinary = true;
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('--- ')) {
        const parsedOld = stripDiffPrefix(line.slice(4));
        pendingOldPath = parsedOld;
        if (parsedOld === '/dev/null') {
          current.kind = 'added';
        } else if (parsedOld !== current.path) {
          current.oldPath = parsedOld;
        }
        seenMinusHeader = true;
        current.rawHeaders.push(line);
        continue;
      }
      if (line.startsWith('+++ ')) {
        const parsedNew = stripDiffPrefix(line.slice(4));
        if (parsedNew === '/dev/null') {
          current.kind = 'deleted';
          if (pendingOldPath && pendingOldPath !== '/dev/null') {
            current.path = pendingOldPath;
          }
        } else {
          current.path = parsedNew;
        }
        current.rawHeaders.push(line);
        continue;
      }
    }

    // Hunk header
    const hunkMatch = line.match(HUNK_HEADER_RE);
    if (hunkMatch) {
      const oldStart = Number.parseInt(hunkMatch[1], 10);
      const oldLines = hunkMatch[2] !== undefined ? Number.parseInt(hunkMatch[2], 10) : 1;
      const newStart = Number.parseInt(hunkMatch[3], 10);
      const newLines = hunkMatch[4] !== undefined ? Number.parseInt(hunkMatch[4], 10) : 1;
      const contextLabel = (hunkMatch[5] ?? '').trim();

      currentHunk = {
        header: line,
        oldStart,
        oldLines,
        newStart,
        newLines,
        contextLabel,
        lines: [],
        additions: 0,
        deletions: 0,
      };
      current.hunks.push(currentHunk);
      oldLineCursor = oldStart;
      newLineCursor = newStart;
      continue;
    }

    // Hunk content lines
    if (currentHunk) {
      if (line.startsWith('\\ No newline at end of file')) {
        currentHunk.lines.push({
          kind: 'meta',
          content: line,
          oldLine: null,
          newLine: null,
        });
        continue;
      }

      if (line.startsWith('+')) {
        const diffLine: DiffLine = {
          kind: 'add',
          content: line.slice(1),
          oldLine: null,
          newLine: newLineCursor++,
        };
        currentHunk.lines.push(diffLine);
        currentHunk.additions++;
        current.additions++;
        continue;
      }

      if (line.startsWith('-')) {
        const diffLine: DiffLine = {
          kind: 'delete',
          content: line.slice(1),
          oldLine: oldLineCursor++,
          newLine: null,
        };
        currentHunk.lines.push(diffLine);
        currentHunk.deletions++;
        current.deletions++;
        continue;
      }

      if (line.startsWith(' ')) {
        currentHunk.lines.push({
          kind: 'context',
          content: line.slice(1),
          oldLine: oldLineCursor++,
          newLine: newLineCursor++,
        });
        continue;
      }

      // Blank trailing line at EOF of patch text
      if (line === '' && i === lines.length - 1) {
        continue;
      }
      // Some editors strip the leading space from blank context lines inside a hunk
      if (line === '') {
        currentHunk.lines.push({
          kind: 'context',
          content: '',
          oldLine: oldLineCursor++,
          newLine: newLineCursor++,
        });
        continue;
      }
      // git format-patch email signature separator "-- " ends the diff cleanly
      if (line === '-- ') {
        break;
      }
    }
  }

  commitFile();
  return files;
}
