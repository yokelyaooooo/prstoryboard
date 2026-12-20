export { parseUnifiedDiff, detectLanguage } from './diff-parser.js';
export { buildStoryboard, classifyChapter, scoreToRiskLevel, TOOL_VERSION } from './story-engine.js';
export { resolveDiffInput } from './git.js';
export { DEMO_DIFF, DEMO_TITLE, DEMO_SOURCE } from './demo.js';
export { renderHtmlReport, escapeHtml, safeJsonForScript } from './reporters/html.js';
export { renderHeroCardSvg, renderBadgeSvg } from './reporters/svg.js';
export { renderMarkdownReport } from './reporters/markdown.js';
export { renderTerminalReport } from './reporters/terminal.js';
export type * from './types.js';
