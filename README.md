<div align="center">

<img src="assets/hero-card.svg" alt="prstoryboard — Turn Any Diff Into a Guided Story" width="100%" />

<p>
  <img src="assets/badge.svg" alt="prstoryboard risk badge" />
  <a href="https://github.com/yokelyaooooo/prstoryboard/actions"><img src="https://img.shields.io/badge/Node-%3E%3D20-38bdf8?style=flat-square&amp;labelColor=070d14" alt="Node >= 20" /></a>
  <a href="#zero-dependencies"><img src="https://img.shields.io/badge/runtime%20deps-0-34d399?style=flat-square&amp;labelColor=070d14" alt="Zero runtime dependencies" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square&amp;labelColor=070d14" alt="MIT License" /></a>
</p>

**Turn any `git diff`, branch comparison, commit range, or `.patch` file into an interactive visual PR Storyboard — zero API keys, zero cloud, 100% local static analysis.**

[English](README.md) · [简体中文](README.zh-CN.md)

</div>

---

## Why `prstoryboard`?

In 2026, AI-assisted PRs frequently touch 10–30 files across schemas, services, routes, components, tests, and CI. Reading them **alphabetically** forces reviewers to reverse-engineer intent under fatigue.

`prstoryboard` solves **AI-generated PR fatigue** deterministically on your own machine:

- **Logical Reading Order** — Groups changed files into narrative chapters (`Data & Types → Core Logic → Interface & Routes → UI & View Layer → Tests → Config & Infra → Docs`) and topologically sorts local imports first.
- **Interactive Module Impact Graph (SVG)** — Visualizes `import`, `test-covers`, and `migration-feeds` edges across changed files colored by risk. Click any node to jump straight to its chapter and diff.
- **Risk & Attention Heatmap (0–100)** — Highlights breaking exported signatures, missing companion tests for changed core logic, destructive SQL migrations, auth/crypto edits, leftover `console.log`/`debugger`/`TODO`, swallowed errors, `.env`/CI permission edits, high-churn hotspots, and giant PR fatigue warnings.
- **Realistic Review Time & Checklist** — Estimates review minutes from hunk complexity and risk weight (not naive line counts), and generates a persistent `localStorage` reviewer checklist with **Copy PR Review Markdown**.
- **Midnight Blueprint HTML Report** — Single self-contained offline HTML file (`#070d14` slate blueprint + cyan/amber accents + **Daylight Vellum** light blueprint toggle), keyboard navigation (`←` / `→`, `V` split/unified, `A` all chapters, `T` theme).

---

## Interactive Walkthrough

<div align="center">
  <img src="assets/demo.gif" alt="prstoryboard interactive chapter walkthrough" width="96%" />
</div>

### Guided Story Mode & Module Impact Graph

<img src="assets/demo-story.png" alt="Guided Story Mode and Module Impact Graph" width="100%" />

### Diff Viewer, Risk Heatmap & Reviewer Checklist

<img src="assets/demo-diff.png" alt="Diff viewer with risk callouts and interactive checklist" width="100%" />

---

## Quick Start

Run directly via the release tarball (no clone required):

```bash
npx --yes https://github.com/yokelyaooooo/prstoryboard/releases/download/v0.1.0/prstoryboard-0.1.0.tgz --demo --html storyboard.html
```

Or run from source:

```bash
git clone https://github.com/yokelyaooooo/prstoryboard.git
cd prstoryboard
npm install
npm test
node dist/cli.js --demo --html storyboard.html
```

### Everyday Commands

```bash
# Auto-detect unstaged diff -> staged diff -> HEAD~1..HEAD -> HEAD
npx prstoryboard

# Compare branch range & export interactive HTML storyboard
npx prstoryboard main..HEAD --html storyboard.html

# Inspect a standalone unified .patch file and generate GitHub PR Markdown
npx prstoryboard changes.patch --markdown pr-summary.md

# Export hero card SVG + compact shield badge + JSON report
npx prstoryboard --demo --svg hero-card.svg --badge badge.svg --json report.json

# Gate CI when overall risk hits high or critical (exits with code 2)
npx prstoryboard main..HEAD --fail-on-risk high
```

---

## CLI Options

| Flag | Description |
| --- | --- |
| `[range\|patch-file]` | Git range (`main..HEAD`), `staged`/`--cached`, or unified `.patch` file path |
| `--demo` | Use the built-in 9-file full-stack billing/webhook refactor demo diff |
| `--title <text>` | Override the PR title displayed across reports |
| `--html <file>` | Write a single self-contained interactive HTML PR Storyboard |
| `--svg <file>` | Write a `1200×630` blueprint PR Storyboard Card SVG |
| `--badge <file>` | Write a compact dynamic risk/time shield badge SVG |
| `--markdown <file>` | Write a drop-in GitHub PR Markdown summary (`--md` alias supported) |
| `--json [file]` | Write JSON report to a file, or emit pure JSON to stdout if omitted |
| `--fail-on-risk <level>` | Exit with code `2` when overall risk meets `high` or `critical` |
| `--no-color` | Disable ANSI colors in terminal output |
| `-v, --version` | Print version and exit |
| `-h, --help` | Print help and exit |

---

## Built-in Risk Detectors

| Signal | What It Flags |
| --- | --- |
| `breaking-export` | Removed exported symbols or changed exported function/class/interface/type signatures (TS/JS, Python, Go, Rust) |
| `missing-test` | Core logic files modified without any companion test file importing or matching them in the diff |
| `data-migration` | SQL migrations, `ALTER TABLE`, and destructive `DROP` / `TRUNCATE` / `DELETE FROM` statements |
| `security-auth` | Auth/crypto/webhook signature changes, SQL template interpolation, dynamic `eval` / `innerHTML` / `child_process` sinks |
| `debug-hygiene` | Newly added `console.log`, `console.debug`, `debugger`, `fmt.Println`, `dbg!`, `TODO`, `FIXME`, `HACK` |
| `swallowed-error` | Empty `catch {}`, `.catch(() => {})`, or `except: pass` handlers |
| `env-secret` | `.env*` edits and runtime environment variable lookups (`process.env.*`, `os.environ`, etc.) |
| `infra-lock` | GitHub Actions workflows (elevated `write-all`/`contents: write` permissions), Dockerfiles, lockfiles |
| `hotspot` | High-churn files (`>= 80` lines, `>= 4` hunks, or `>= 30%` of PR churn) |
| `pr-size` | Large (`>= 400` lines / `>= 12` files) and giant (`>= 800` lines / `>= 20` files) PR fatigue warnings |

---

## Zero Dependencies & Security

- **Zero runtime dependencies** — uses only Node.js built-ins (`node:fs`, `node:path`, `node:child_process`).
- **Zero network / zero cloud** — generated HTML storyboards contain no external scripts, CDNs, or remote fonts.
- **Safe HTML/JSON embedding** — `<`, `>`, `&`, `\u2028`, and `\u2029` are escaped inside embedded JSON (`safeJsonForScript`), and all rendered HTML/SVG text is escaped.
- **Safe git execution** — invokes `git` with `execFileSync` argument arrays (no shell interpolation).

---

## GitHub Actions Example

```yaml
- name: PR Storyboard Summary
  run: |
    npx --yes https://github.com/yokelyaooooo/prstoryboard/releases/download/v0.1.0/prstoryboard-0.1.0.tgz \
      origin/${{ github.base_ref }}..HEAD \
      --markdown pr-summary.md \
      --html storyboard.html \
      --fail-on-risk critical
```

---

## Contributing & License

- Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
- Security disclosures — see [SECURITY.md](SECURITY.md).
- Licensed under the [MIT License](LICENSE) © 2026 [yokelyaooooo](https://github.com/yokelyaooooo/prstoryboard).
