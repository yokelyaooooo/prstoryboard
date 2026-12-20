#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DEMO_DIFF, DEMO_SOURCE, DEMO_TITLE } from './demo.js';
import { parseUnifiedDiff } from './diff-parser.js';
import { resolveDiffInput } from './git.js';
import { renderHtmlReport } from './reporters/html.js';
import { renderMarkdownReport } from './reporters/markdown.js';
import { renderBadgeSvg, renderHeroCardSvg } from './reporters/svg.js';
import { renderTerminalReport } from './reporters/terminal.js';
import { buildStoryboard, TOOL_VERSION } from './story-engine.js';
import type { RiskLevel } from './types.js';

interface CliOptions {
  target?: string;
  demo: boolean;
  title?: string;
  htmlPath?: string;
  svgPath?: string;
  badgePath?: string;
  markdownPath?: string;
  jsonMode: boolean;
  jsonPath?: string;
  failOnRisk?: 'high' | 'critical';
  noColor: boolean;
  help: boolean;
  version: boolean;
}

const HELP_TEXT = `prstoryboard v${TOOL_VERSION} — Turn any git diff or .patch into a visual PR Storyboard

Usage:
  prstoryboard [range|patch-file] [options]

Examples:
  prstoryboard                                  # auto-detect git diff / staged / HEAD~1..HEAD
  prstoryboard main..HEAD --html story.html     # compare branch range & export interactive HTML
  prstoryboard fix.patch --markdown pr.md       # analyze a unified .patch file
  prstoryboard --demo --html storyboard.html    # explore built-in billing refactor demo

Options:
  --demo                    Use the built-in multi-file billing refactor demo diff
  --title <text>            Override PR title shown in reports
  --html <file>             Write single self-contained interactive HTML storyboard
  --svg <file>              Write 1200x630 PR storyboard hero card SVG
  --badge <file>            Write compact shield badge SVG
  --markdown <file>         Write drop-in GitHub PR summary Markdown
  --json [file]             Emit JSON report to file, or stdout if no path given
  --fail-on-risk <level>    Exit with code 2 if overall risk >= level (high | critical)
  --no-color                Disable ANSI colors in terminal output
  -v, --version             Print version and exit
  -h, --help                Show this help text
`;

function requireValue(args: string[], idx: number, flag: string): string {
  const val = args[idx + 1];
  if (!val || val.startsWith('-')) {
    throw new Error(`Missing value for ${flag}`);
  }
  return val;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    demo: false,
    jsonMode: false,
    noColor: false,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '-v':
      case '--version':
        opts.version = true;
        break;
      case '--demo':
        opts.demo = true;
        break;
      case '--no-color':
        opts.noColor = true;
        break;
      case '--title':
        opts.title = requireValue(argv, i, arg);
        i++;
        break;
      case '--html':
        opts.htmlPath = requireValue(argv, i, arg);
        i++;
        break;
      case '--svg':
        opts.svgPath = requireValue(argv, i, arg);
        i++;
        break;
      case '--badge':
        opts.badgePath = requireValue(argv, i, arg);
        i++;
        break;
      case '--markdown':
      case '--md':
        opts.markdownPath = requireValue(argv, i, arg);
        i++;
        break;
      case '--json': {
        opts.jsonMode = true;
        const next = argv[i + 1];
        if (next && !next.startsWith('-')) {
          opts.jsonPath = next;
          i++;
        }
        break;
      }
      case '--fail-on-risk': {
        const val = requireValue(argv, i, arg).toLowerCase();
        if (val !== 'high' && val !== 'critical') {
          throw new Error(`Invalid --fail-on-risk value "${val}". Use "high" or "critical".`);
        }
        opts.failOnRisk = val;
        i++;
        break;
      }
      case '--cached':
      case '--staged':
        if (opts.target) {
          throw new Error(`Unexpected extra positional argument: ${arg}`);
        }
        opts.target = arg;
        break;
      default:
        if (arg.startsWith('-')) {
          throw new Error(`Unknown option: ${arg}`);
        }
        if (opts.target) {
          throw new Error(`Unexpected extra positional argument: ${arg}`);
        }
        opts.target = arg;
        break;
    }
  }
  return opts;
}

function writeTextFile(filePath: string, content: string): string {
  const abs = path.resolve(process.cwd(), filePath);
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, content, 'utf8');
  return abs;
}

function riskRank(level: RiskLevel): number {
  switch (level) {
    case 'critical':
      return 3;
    case 'high':
      return 2;
    case 'medium':
      return 1;
    default:
      return 0;
  }
}

function main(): void {
  let opts: CliOptions;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`Error: ${(err as Error).message}\nRun "prstoryboard --help" for usage.\n`);
    process.exit(1);
  }

  if (opts.help) {
    process.stdout.write(HELP_TEXT);
    return;
  }
  if (opts.version) {
    process.stdout.write(`${TOOL_VERSION}\n`);
    return;
  }

  let input: { diffText: string; sourceLabel: string; title: string };
  try {
    if (opts.demo) {
      input = {
        diffText: DEMO_DIFF,
        sourceLabel: DEMO_SOURCE,
        title: opts.title ?? DEMO_TITLE,
      };
    } else {
      const resolved = resolveDiffInput(opts.target);
      input = {
        diffText: resolved.diffText,
        sourceLabel: resolved.sourceLabel,
        title: opts.title ?? resolved.title,
      };
    }
  } catch (err) {
    process.stderr.write(`Error: ${(err as Error).message}\n`);
    process.exit(1);
  }

  const parsedFiles = parseUnifiedDiff(input.diffText);
  const report = buildStoryboard(parsedFiles, {
    title: input.title,
    sourceLabel: input.sourceLabel,
  });

  const saved: string[] = [];
  if (opts.htmlPath) {
    saved.push(`HTML storyboard -> ${writeTextFile(opts.htmlPath, renderHtmlReport(report))}`);
  }
  if (opts.svgPath) {
    saved.push(`Hero card SVG   -> ${writeTextFile(opts.svgPath, renderHeroCardSvg(report))}`);
  }
  if (opts.badgePath) {
    saved.push(`Badge SVG       -> ${writeTextFile(opts.badgePath, renderBadgeSvg(report))}`);
  }
  if (opts.markdownPath) {
    saved.push(`Markdown PR     -> ${writeTextFile(opts.markdownPath, renderMarkdownReport(report))}`);
  }
  if (opts.jsonMode && opts.jsonPath) {
    saved.push(`JSON report     -> ${writeTextFile(opts.jsonPath, JSON.stringify(report, null, 2) + '\n')}`);
  }

  const jsonToStdout = opts.jsonMode && !opts.jsonPath;
  if (jsonToStdout) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    for (const msg of saved) process.stderr.write(`Saved ${msg}\n`);
  } else {
    const colorEnabled = !opts.noColor && !process.env.NO_COLOR && Boolean(process.stdout.isTTY);
    process.stdout.write(renderTerminalReport(report, { color: colorEnabled }));
    if (saved.length > 0) {
      process.stdout.write('\nSaved artifacts:\n');
      for (const msg of saved) process.stdout.write(`  - ${msg}\n`);
    }
  }

  if (opts.failOnRisk) {
    const threshold = riskRank(opts.failOnRisk);
    const actual = riskRank(report.meta.overallRiskLevel);
    if (actual >= threshold) {
      process.stderr.write(
        `\nRisk gate failed: overall risk ${report.meta.overallRiskLevel.toUpperCase()} (${report.meta.overallRiskScore}) meets threshold ${opts.failOnRisk.toUpperCase()}.\n`,
      );
      process.exit(2);
    }
  }
}

main();
