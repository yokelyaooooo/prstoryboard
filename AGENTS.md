# AGENTS.md

Guidance for AI coding assistants working in `prstoryboard`.

## Project Overview

`prstoryboard` turns any `git diff`, branch comparison, commit range, or unified `.patch` file into an interactive self-contained HTML PR Storyboard, module impact graph, risk heatmap, SVG hero card, shield badge, Markdown PR summary, and terminal timeline.

## Key Constraints

- **Runtime dependencies:** MUST stay zero (`package.json` has no `dependencies` field).
- **Dev dependencies:** Only `typescript` and `@types/node`.
- **Node version:** `>= 20`, ESM (`"type": "module"`), compiled via `tsc` to `dist/`.
- **Tests:** `npm test` runs `npm run build && node --test test/prstoryboard.test.mjs` (no glob).
- **No external requests:** Generated HTML reports must remain 100% offline/self-contained with zero CDN dependencies.
- **Git safety:** Always call `git` via `execFileSync` argument arrays, never shell strings.
- **XSS safety:** All embedded JSON in `<script>` must pass through `safeJsonForScript()`. All HTML/SVG text must be escaped.

## Module Map

- `src/types.ts` — shared TypeScript interfaces
- `src/diff-parser.ts` — unified diff parser + multi-language symbol/import/export extractor
- `src/story-engine.ts` — chapter ordering, topological sort, module impact graph, risk heatmap, review time estimator, checklist generator
- `src/git.ts` — safe local git/patch input resolver
- `src/demo.ts` — built-in realistic billing/webhook refactor diff
- `src/reporters/html.ts` — Midnight Blueprint interactive HTML storyboard
- `src/reporters/svg.ts` — `1200×630` hero card SVG + compact shield badge SVG
- `src/reporters/markdown.ts` — drop-in GitHub PR Markdown summary
- `src/reporters/terminal.ts` — ANSI-aware terminal timeline & heatmap
- `src/cli.ts` — CLI entrypoint
- `src/index.ts` — library barrel export
