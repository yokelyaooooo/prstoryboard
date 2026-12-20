# Contributing to prstoryboard

Thank you for helping make code review calmer and faster.

## Development Setup

Requirements: **Node.js >= 20** and **git**.

```bash
npm install
npm test
npm run demo
```

## Design Principles

1. **Zero runtime dependencies.** Everything runs on Node built-ins only (`node:fs`, `node:path`, `node:child_process`).
2. **Zero cloud, zero API keys.** All parsing, ordering, graphing, and risk scoring must remain 100% deterministic local static analysis.
3. **XSS-safe outputs.** Escape all untrusted diff content in HTML/SVG/JSON outputs. Use `escapeHtml` and `safeJsonForScript`.
4. **Honest heuristics.** Keep risk detectors high-signal and avoid noisy false positives on docs, tests, or lockfiles.

## Submitting Changes

- Add or update unit tests in `test/prstoryboard.test.mjs` (uses `node:test`, no extra test framework).
- Run `npm test` before opening a PR.
- Keep PRs focused and small — try running `node dist/cli.js --html preview.html` on your own branch!
