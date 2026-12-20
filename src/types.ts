export type ChangeKind = 'added' | 'deleted' | 'modified' | 'renamed' | 'copied';

export type DiffLineKind = 'context' | 'add' | 'delete' | 'meta';

export interface DiffLine {
  kind: DiffLineKind;
  content: string;
  oldLine: number | null;
  newLine: number | null;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  contextLabel: string;
  lines: DiffLine[];
  additions: number;
  deletions: number;
}

export type SymbolKind =
  | 'function'
  | 'class'
  | 'type'
  | 'interface'
  | 'enum'
  | 'const'
  | 'export'
  | 'sql'
  | 'route'
  | 'key';

export interface SymbolChange {
  name: string;
  kind: SymbolKind;
  change: 'added' | 'removed' | 'modified';
  exported: boolean;
  signature?: string;
  previousSignature?: string;
  line: number;
}

export interface ExportChange {
  name: string;
  kind: SymbolKind;
  change: 'added' | 'removed' | 'modified';
  signature: string;
  previousSignature?: string;
  line: number;
}

export interface ImportRef {
  raw: string;
  kind: 'local' | 'package' | 'std';
  line: number;
}

export interface FileDiff {
  id: string;
  path: string;
  oldPath: string | null;
  kind: ChangeKind;
  isBinary: boolean;
  language: string;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
  symbols: SymbolChange[];
  imports: ImportRef[];
  exportsAdded: ExportChange[];
  exportsRemoved: ExportChange[];
  exportsModified: ExportChange[];
  sqlTables: string[];
  rawHeaders: string[];
}

export type ChapterId =
  | 'data'
  | 'core'
  | 'interface'
  | 'ui'
  | 'tests'
  | 'config'
  | 'docs';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export type RiskCategory =
  | 'hotspot'
  | 'missing-test'
  | 'security-auth'
  | 'data-migration'
  | 'breaking-export'
  | 'debug-hygiene'
  | 'swallowed-error'
  | 'infra-lock'
  | 'pr-size'
  | 'env-secret';

export interface RiskFinding {
  id: string;
  category: RiskCategory;
  severity: RiskLevel;
  scoreImpact: number;
  title: string;
  detail: string;
  filePath: string | null;
  line: number | null;
  suggestion: string;
}

export interface FileAnalysis {
  file: FileDiff;
  chapter: ChapterId;
  riskScore: number;
  riskLevel: RiskLevel;
  reviewMinutes: number;
  findings: RiskFinding[];
  isHotspot: boolean;
  missingCompanionTest: boolean;
  narrativeNote: string;
  orderIndex: number;
  dependsOn: string[];
  dependedBy: string[];
}

export interface Chapter {
  id: ChapterId;
  index: number;
  code: string;
  title: string;
  subtitle: string;
  why: string;
  files: FileAnalysis[];
  additions: number;
  deletions: number;
  riskScore: number;
  riskLevel: RiskLevel;
  reviewMinutes: number;
}

export interface GraphNode {
  id: string;
  path: string;
  label: string;
  chapter: ChapterId;
  riskScore: number;
  riskLevel: RiskLevel;
  additions: number;
  deletions: number;
  orderIndex: number;
  x: number;
  y: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: 'import' | 'test-covers' | 'migration-feeds';
  label: string;
}

export interface ImpactGraph {
  width: number;
  height: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface ChecklistItem {
  id: string;
  text: string;
  priority: 'must' | 'should' | 'nice';
  category: string;
  filePath: string | null;
  done: boolean;
}

export interface StoryboardMeta {
  title: string;
  sourceLabel: string;
  generatedAt: string;
  toolVersion: string;
  totalFiles: number;
  totalAdditions: number;
  totalDeletions: number;
  totalHunks: number;
  binaryFiles: number;
  renamedFiles: number;
  estimatedMinutes: number;
  overallRiskScore: number;
  overallRiskLevel: RiskLevel;
  prSizeLabel: string;
}

export interface StoryboardReport {
  meta: StoryboardMeta;
  chapters: Chapter[];
  files: FileAnalysis[];
  findings: RiskFinding[];
  graph: ImpactGraph;
  checklist: ChecklistItem[];
  summary: string;
  highlights: string[];
}
