import type { StoryboardReport } from '../types.js';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderHtmlReport(report: StoryboardReport): string {
  const safeTitle = escapeHtml(report.meta.title);
  const embeddedData = safeJsonForScript(report);

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle} — prstoryboard</title>
<style>
  :root,
  [data-theme="dark"] {
    --bg: #070d14;
    --bg-elev: #0b1521;
    --bg-panel: #0d1a28;
    --bg-code: #08111b;
    --bg-hover: #122436;
    --grid-minor: rgba(56, 189, 248, 0.045);
    --grid-major: rgba(56, 189, 248, 0.095);
    --border: #1a334b;
    --border-strong: #274a6b;
    --ink: #e6eef8;
    --ink-soft: #9bb1c7;
    --ink-mute: #5f7a96;
    --cyan: #38bdf8;
    --cyan-soft: rgba(56, 189, 248, 0.14);
    --amber: #f59e0b;
    --amber-soft: rgba(245, 158, 11, 0.14);
    --emerald: #34d399;
    --emerald-soft: rgba(52, 211, 153, 0.13);
    --rose: #f43f5e;
    --rose-soft: rgba(244, 63, 94, 0.14);
    --add-bg: rgba(16, 185, 129, 0.11);
    --add-gutter: rgba(16, 185, 129, 0.22);
    --del-bg: rgba(244, 63, 94, 0.11);
    --del-gutter: rgba(244, 63, 94, 0.22);
    --hunk-bg: rgba(56, 189, 248, 0.08);
    --tok-kw: #7dd3fc;
    --tok-str: #86efac;
    --tok-cmt: #647c94;
    --tok-num: #fcd34d;
    --tok-type: #c4b5fd;
    --shadow: 0 12px 32px rgba(2, 8, 16, 0.48);
  }

  [data-theme="light"] {
    --bg: #edf3f9;
    --bg-elev: #f7fafd;
    --bg-panel: #ffffff;
    --bg-code: #f5f9fc;
    --bg-hover: #e6eff8;
    --grid-minor: rgba(2, 132, 199, 0.055);
    --grid-major: rgba(2, 132, 199, 0.11);
    --border: #c6d7e8;
    --border-strong: #92b2cf;
    --ink: #0d2236;
    --ink-soft: #36526d;
    --ink-mute: #65809a;
    --cyan: #0284c7;
    --cyan-soft: rgba(2, 132, 199, 0.11);
    --amber: #b45309;
    --amber-soft: rgba(180, 83, 9, 0.11);
    --emerald: #047857;
    --emerald-soft: rgba(4, 120, 87, 0.10);
    --rose: #be123c;
    --rose-soft: rgba(190, 18, 60, 0.10);
    --add-bg: rgba(4, 120, 87, 0.09);
    --add-gutter: rgba(4, 120, 87, 0.18);
    --del-bg: rgba(190, 18, 60, 0.08);
    --del-gutter: rgba(190, 18, 60, 0.16);
    --hunk-bg: rgba(2, 132, 199, 0.08);
    --tok-kw: #0369a1;
    --tok-str: #047857;
    --tok-cmt: #647c94;
    --tok-num: #b45309;
    --tok-type: #6d28d9;
    --shadow: 0 8px 24px rgba(13, 34, 54, 0.08);
  }

  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }

  body {
    font-family: 'Sora', 'Segoe UI Variable Display', 'Avenir Next', 'Bahnschrift', system-ui, sans-serif;
    background-color: var(--bg);
    background-image:
      radial-gradient(circle at 82% 8%, rgba(56, 189, 248, 0.11), transparent 36%),
      radial-gradient(circle at 12% 86%, rgba(245, 158, 11, 0.07), transparent 34%),
      linear-gradient(to right, var(--grid-major) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-major) 1px, transparent 1px),
      linear-gradient(to right, var(--grid-minor) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-minor) 1px, transparent 1px);
    background-size: 100% 100%, 100% 100%, 120px 120px, 120px 120px, 24px 24px, 24px 24px;
    color: var(--ink);
    min-height: 100vh;
    line-height: 1.48;
  }

  code, pre, .mono {
    font-family: 'JetBrains Mono', 'Cascadia Code', 'SFMono-Regular', ui-monospace, Menlo, Consolas, monospace;
  }

  .shell {
    max-width: 1440px;
    margin: 0 auto;
    padding: 18px 20px 44px;
  }

  /* Header blueprint frame */
  .topbar {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 20px;
    background: var(--bg-elev);
    border: 1px solid var(--border);
    border-radius: 10px;
    box-shadow: var(--shadow);
  }
  .topbar::before,
  .topbar::after {
    content: '';
    position: absolute;
    width: 10px;
    height: 10px;
    border-color: var(--cyan);
    border-style: solid;
    opacity: 0.7;
    pointer-events: none;
  }
  .topbar::before { top: -1px; left: -1px; border-width: 2px 0 0 2px; border-top-left-radius: 10px; }
  .topbar::after { bottom: -1px; right: -1px; border-width: 0 2px 2px 0; border-bottom-right-radius: 10px; }

  .brand-block {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    min-width: 260px;
    flex: 1 1 420px;
  }
  .brand-mark {
    flex: 0 0 auto;
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: var(--bg-panel);
    border: 1px solid var(--border-strong);
    display: grid;
    place-items: center;
  }
  .stamp-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }
  .sheet-stamp {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--cyan);
    background: var(--cyan-soft);
    border: 1px solid rgba(56, 189, 248, 0.32);
    padding: 2px 7px;
    border-radius: 4px;
  }
  .source-tag {
    font-size: 11px;
    color: var(--ink-mute);
  }
  .pr-title {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.25;
  }
  .pr-summary {
    margin: 5px 0 0;
    font-size: 12.5px;
    color: var(--ink-soft);
  }

  .kpi-cluster {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .gauge-card {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border-radius: 8px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
  }
  .kpi-mini {
    display: flex;
    flex-direction: column;
    padding: 6px 11px;
    border-radius: 8px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    min-width: 72px;
  }
  .kpi-mini .k-lbl {
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-mute);
    text-transform: uppercase;
  }
  .kpi-mini .k-val {
    font-size: 15px;
    font-weight: 700;
    margin-top: 1px;
  }
  .add-ink { color: var(--emerald); }
  .del-ink { color: var(--rose); }
  .cyan-ink { color: var(--cyan); }
  .amber-ink { color: var(--amber); }
  .rose-ink { color: var(--rose); }

  .top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  button {
    font-family: inherit;
    cursor: pointer;
    border: 1px solid var(--border);
    background: var(--bg-panel);
    color: var(--ink);
    border-radius: 6px;
    padding: 6px 11px;
    font-size: 12px;
    font-weight: 600;
    transition: border-color 0.15s, background 0.15s, color 0.15s, transform 0.1s;
  }
  button:hover { border-color: var(--cyan); background: var(--bg-hover); }
  button:active { transform: translateY(1px); }
  button:disabled { opacity: 0.42; cursor: not-allowed; }
  .btn-primary {
    background: var(--cyan-soft);
    border-color: rgba(56, 189, 248, 0.45);
    color: var(--cyan);
  }
  .btn-primary:hover { background: rgba(56, 189, 248, 0.24); }

  /* Risk badges */
  .risk-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    padding: 2px 7px;
    border-radius: 4px;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .risk-low { color: var(--emerald); background: var(--emerald-soft); border: 1px solid rgba(52, 211, 153, 0.32); }
  .risk-medium { color: var(--cyan); background: var(--cyan-soft); border: 1px solid rgba(56, 189, 248, 0.32); }
  .risk-high { color: var(--amber); background: var(--amber-soft); border: 1px solid rgba(245, 158, 11, 0.38); }
  .risk-critical { color: var(--rose); background: var(--rose-soft); border: 1px solid rgba(244, 63, 94, 0.42); }
  .risk-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; flex: 0 0 auto; }
  .dot-low { background: var(--emerald); }
  .dot-medium { background: var(--cyan); }
  .dot-high { background: var(--amber); }
  .dot-critical { background: var(--rose); }

  /* Story Stepper */
  .stepper-panel {
    margin-top: 14px;
    background: var(--bg-elev);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }
  .stepper-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px;
    flex-wrap: wrap;
  }
  .stepper-pills {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    flex: 1 1 auto;
  }
  .step-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 10px;
    font-size: 11.5px;
    border-radius: 6px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    color: var(--ink-soft);
  }
  .step-btn .s-code { font-size: 10px; color: var(--ink-mute); font-weight: 700; }
  .step-btn .s-cnt { font-size: 10px; color: var(--ink-mute); padding: 0 4px; border-radius: 3px; background: var(--bg); }
  .step-btn.active {
    color: var(--ink);
    border-color: var(--cyan);
    background: var(--cyan-soft);
    box-shadow: inset 0 -2px 0 var(--cyan);
  }
  .step-btn.active .s-code { color: var(--cyan); }
  .step-nav {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .progress-track {
    height: 3px;
    background: var(--border);
    width: 100%;
  }
  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--cyan), var(--emerald));
    width: 14%;
    transition: width 0.25s ease;
  }

  /* Upper blueprint telemetry band: Impact Graph + Risk Heatmap */
  .telemetry-grid {
    margin-top: 14px;
    display: grid;
    grid-template-columns: minmax(0, 1.85fr) minmax(300px, 1fr);
    gap: 14px;
  }
  .panel {
    background: var(--bg-elev);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 14px;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--border);
  }
  .panel-title {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: var(--cyan);
  }
  .legend {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 10.5px;
    color: var(--ink-mute);
    flex-wrap: wrap;
  }
  .legend-item { display: inline-flex; align-items: center; gap: 4px; }
  .legend-line { width: 14px; height: 2px; display: inline-block; border-radius: 1px; }
  .legend-dash { width: 14px; height: 0; border-top: 2px dashed var(--emerald); display: inline-block; }

  .graph-wrap {
    padding: 10px 12px 12px;
    overflow-x: auto;
    min-height: 170px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-code);
  }
  .graph-wrap svg {
    width: 100%;
    height: auto;
    max-height: 280px;
    display: block;
  }
  .g-node { cursor: pointer; transition: opacity 0.16s ease; }
  .g-node rect { transition: stroke-width 0.15s, fill 0.15s; }
  .g-node:hover rect { stroke-width: 2.2; }
  .g-edge { transition: opacity 0.16s ease, stroke-width 0.16s ease; }
  .dimmed { opacity: 0.16; }

  .heatmap-body {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 280px;
    overflow-y: auto;
  }
  .hm-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 74px 30px;
    align-items: center;
    gap: 8px;
    padding: 5px 7px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--ink);
    text-align: left;
    width: 100%;
  }
  .hm-row:hover {
    background: var(--bg-hover);
    border-color: var(--border-strong);
  }
  .hm-row.is-active {
    border-color: var(--cyan);
    background: var(--cyan-soft);
  }
  .hm-path {
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .hm-bar {
    display: block;
    height: 7px;
    background: var(--bg-code);
    border-radius: 99px;
    overflow: hidden;
    border: 1px solid var(--border);
  }
  .hm-fill {
    display: block;
    height: 100%;
    border-radius: 99px;
  }
  .hm-score { font-size: 11px; font-weight: 700; text-align: right; }

  /* Lower Main Workspace */
  .workspace-grid {
    margin-top: 14px;
    display: grid;
    grid-template-columns: minmax(0, 1.85fr) minmax(300px, 1fr);
    gap: 14px;
    align-items: start;
  }

  .chapter-banner {
    padding: 14px 16px;
    background: var(--bg-panel);
    border: 1px solid var(--border);
    border-left: 4px solid var(--cyan);
    border-radius: 10px;
    margin-bottom: 12px;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 12px;
    align-items: flex-start;
  }
  .ch-head-line {
    display: flex;
    align-items: center;
    gap: 9px;
    flex-wrap: wrap;
  }
  .ch-code-pill {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--cyan);
    background: var(--cyan-soft);
    border: 1px solid rgba(56, 189, 248, 0.35);
    padding: 2px 7px;
    border-radius: 4px;
  }
  .ch-title { margin: 0; font-size: 17px; font-weight: 700; }
  .ch-why { margin: 6px 0 0; font-size: 12.5px; color: var(--ink-soft); max-width: 68ch; }
  .ch-meta-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .mode-switch {
    display: inline-flex;
    border: 1px solid var(--border);
    border-radius: 6px;
    overflow: hidden;
    background: var(--bg-code);
  }
  .mode-switch button {
    border: none;
    border-radius: 0;
    padding: 5px 9px;
    font-size: 11px;
    background: transparent;
    color: var(--ink-mute);
  }
  .mode-switch button.active {
    background: var(--cyan-soft);
    color: var(--cyan);
  }

  /* File Diff Cards */
  .file-card {
    background: var(--bg-elev);
    border: 1px solid var(--border);
    border-radius: 10px;
    margin-bottom: 12px;
    overflow: hidden;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .file-card.pulse {
    border-color: var(--cyan);
    box-shadow: 0 0 0 2px var(--cyan-soft);
  }
  .file-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--border);
  }
  .file-id-group {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .file-order {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--ink-mute);
    background: var(--bg-code);
    border: 1px solid var(--border);
    padding: 1px 6px;
    border-radius: 4px;
  }
  .kind-pill {
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.05em;
    padding: 2px 5px;
    border-radius: 3px;
    text-transform: uppercase;
  }
  .kind-added { color: var(--emerald); background: var(--emerald-soft); }
  .kind-deleted { color: var(--rose); background: var(--rose-soft); }
  .kind-modified { color: var(--cyan); background: var(--cyan-soft); }
  .kind-renamed { color: var(--amber); background: var(--amber-soft); }
  .file-path {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink);
    word-break: break-all;
  }
  .file-stats {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 11px;
  }
  .sym-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 7px 14px;
    border-bottom: 1px solid var(--border);
    background: rgba(56, 189, 248, 0.025);
  }
  .sym-chip {
    font-size: 10.5px;
    padding: 2px 7px;
    border-radius: 4px;
    background: var(--bg-code);
    border: 1px solid var(--border);
    color: var(--ink-soft);
  }
  .sym-chip.sym-modified { border-color: rgba(245, 158, 11, 0.45); color: var(--amber); }
  .sym-chip.sym-removed { border-color: rgba(244, 63, 94, 0.45); color: var(--rose); }
  .sym-chip.sym-added { border-color: rgba(52, 211, 153, 0.35); color: var(--emerald); }

  .finding-strip {
    padding: 8px 14px;
    border-bottom: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: var(--bg-elev);
  }
  .finding-alert {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    padding: 7px 10px;
    border-radius: 6px;
    font-size: 11.5px;
    border: 1px solid var(--border);
    background: var(--bg-panel);
  }
  .finding-alert.sev-critical { border-left: 3px solid var(--rose); background: var(--rose-soft); }
  .finding-alert.sev-high { border-left: 3px solid var(--amber); background: var(--amber-soft); }
  .finding-alert.sev-medium { border-left: 3px solid var(--cyan); background: var(--cyan-soft); }
  .finding-alert.sev-low { border-left: 3px solid var(--emerald); background: var(--emerald-soft); }
  .finding-alert strong { display: block; color: var(--ink); font-size: 12px; }
  .finding-alert .fa-detail { color: var(--ink-soft); margin-top: 2px; }

  /* Diff Tables */
  .diff-scroll {
    overflow-x: auto;
    background: var(--bg-code);
  }
  table.diff-table {
    width: 100%;
    border-collapse: collapse;
    font-family: 'JetBrains Mono', 'Cascadia Code', ui-monospace, Menlo, Consolas, monospace;
    font-size: 11.5px;
    line-height: 1.5;
    table-layout: fixed;
  }
  .diff-table td {
    padding: 0 8px;
    vertical-align: top;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .diff-table .ln {
    width: 42px;
    text-align: right;
    color: var(--ink-mute);
    user-select: none;
    padding: 0 6px;
    border-right: 1px solid var(--border);
  }
  .diff-table .sig {
    width: 18px;
    text-align: center;
    user-select: none;
    padding: 0 2px;
    color: var(--ink-mute);
  }
  .diff-table tr.hunk-row td {
    background: var(--hunk-bg);
    color: var(--cyan);
    padding: 4px 10px;
    font-size: 11px;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .diff-table tr.add-row td.code-cell { background: var(--add-bg); }
  .diff-table tr.add-row td.ln, .diff-table tr.add-row td.sig { background: var(--add-gutter); color: var(--emerald); }
  .diff-table tr.del-row td.code-cell { background: var(--del-bg); }
  .diff-table tr.del-row td.ln, .diff-table tr.del-row td.sig { background: var(--del-gutter); color: var(--rose); }
  .diff-table td.code-cell {
    width: auto;
  }
  .finding-alert code {
    font-size: 11px;
    padding: 0 4px;
    border-radius: 3px;
    background: rgba(56, 189, 248, 0.10);
    border: 1px solid rgba(56, 189, 248, 0.2);
  }
  .diff-table td.split-empty { background: repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(95, 122, 150, 0.06) 5px, rgba(95, 122, 150, 0.06) 10px); }
  .diff-table td.split-mid { border-left: 1px solid var(--border-strong); }
  .diff-table td.add-cell { background: var(--add-bg); }
  .diff-table td.del-cell { background: var(--del-bg); }
  .diff-table td.ln-add { background: var(--add-gutter); color: var(--emerald); }
  .diff-table td.ln-del { background: var(--del-gutter); color: var(--rose); }

  .tk-kw { color: var(--tok-kw); font-weight: 600; }
  .tk-str { color: var(--tok-str); }
  .tk-cmt { color: var(--tok-cmt); font-style: italic; }
  .tk-num { color: var(--tok-num); }
  .tk-type { color: var(--tok-type); }

  /* Right rail: Checklist + Findings Digest */
  .rail-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
    position: sticky;
    top: 14px;
  }
  .checklist-body { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 8px; }
  .chk-progress {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: var(--ink-soft);
  }
  .chk-bar { height: 5px; background: var(--bg-code); border-radius: 99px; overflow: hidden; border: 1px solid var(--border); }
  .chk-bar-fill { height: 100%; background: var(--emerald); width: 0%; transition: width 0.2s; }
  .chk-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 7px 8px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--bg-panel);
    font-size: 11.5px;
    cursor: pointer;
    transition: border-color 0.15s, opacity 0.15s;
  }
  .chk-item:hover { border-color: var(--cyan); }
  .chk-item.done { opacity: 0.62; }
  .chk-item.done .chk-text { text-decoration: line-through; }
  .chk-item input { margin-top: 2px; accent-color: var(--emerald); cursor: pointer; }
  .prio-pill {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.05em;
    padding: 1px 4px;
    border-radius: 3px;
    margin-right: 4px;
    text-transform: uppercase;
  }
  .prio-must { color: var(--rose); background: var(--rose-soft); }
  .prio-should { color: var(--amber); background: var(--amber-soft); }
  .prio-nice { color: var(--cyan); background: var(--cyan-soft); }

  .digest-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 7px; max-height: 290px; overflow-y: auto; }
  .filter-row { display: flex; gap: 5px; }
  .filter-row button { padding: 3px 7px; font-size: 10.5px; }
  .filter-row button.active { border-color: var(--cyan); color: var(--cyan); background: var(--cyan-soft); }
  .digest-item {
    padding: 7px 9px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--bg-panel);
    font-size: 11.5px;
    cursor: pointer;
    text-align: left;
    color: var(--ink);
    width: 100%;
  }
  .digest-item:hover { border-color: var(--cyan); }
  .digest-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 2px; }
  .digest-file { font-size: 10px; color: var(--ink-mute); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    padding: 9px 14px;
    background: var(--bg-panel);
    border: 1px solid var(--emerald);
    color: var(--emerald);
    border-radius: 7px;
    font-size: 12px;
    font-weight: 600;
    box-shadow: var(--shadow);
    opacity: 0;
    transform: translateY(8px);
    pointer-events: none;
    transition: opacity 0.2s, transform 0.2s;
    z-index: 50;
  }
  .toast.show { opacity: 1; transform: translateY(0); }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(2, 6, 12, 0.72);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
    z-index: 60;
  }
  .modal-backdrop.open { display: flex; }
  .modal-box {
    width: min(720px, 100%);
    background: var(--bg-elev);
    border: 1px solid var(--border-strong);
    border-radius: 10px;
    padding: 16px;
    box-shadow: var(--shadow);
  }
  .modal-box textarea {
    width: 100%;
    height: 260px;
    margin: 10px 0;
    background: var(--bg-code);
    color: var(--ink);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 10px;
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    font-size: 11.5px;
  }

  .empty-state {
    padding: 36px 24px;
    text-align: center;
    color: var(--ink-mute);
    background: var(--bg-elev);
    border: 1px dashed var(--border-strong);
    border-radius: 10px;
  }
  .kbd {
    font-size: 10px;
    padding: 1px 5px;
    border: 1px solid var(--border-strong);
    border-radius: 3px;
    color: var(--ink-mute);
    background: var(--bg-code);
  }
  .footer-note {
    margin-top: 24px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 11px;
    color: var(--ink-mute);
  }

  @media (max-width: 1024px) {
    .telemetry-grid,
    .workspace-grid {
      grid-template-columns: 1fr;
    }
    .rail-stack { position: static; }
  }
  @media (max-width: 640px) {
    .shell { padding: 12px 10px 30px; }
    .pr-title { font-size: 17px; }
  }
</style>
</head>
<body>
<div class="shell">
  <header class="topbar">
    <div class="brand-block">
      <div class="brand-mark" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <path d="M5 8H16M5 14H23M5 20H14" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="21" cy="8" r="2.6" fill="#34d399"/>
          <circle cx="20" cy="20" r="2.6" fill="#f59e0b"/>
        </svg>
      </div>
      <div style="min-width:0">
        <div class="stamp-row">
          <span class="sheet-stamp mono">PRSTORYBOARD // A-01</span>
          <span class="source-tag mono" id="source-label"></span>
        </div>
        <h1 class="pr-title" id="pr-title">${safeTitle}</h1>
        <p class="pr-summary" id="pr-summary"></p>
      </div>
    </div>

    <div class="kpi-cluster" id="kpi-cluster"></div>

    <div class="top-actions">
      <button type="button" id="btn-theme" title="Toggle Midnight Blueprint / Daylight Vellum (T)">Theme: Dark</button>
      <button type="button" id="btn-copy-md" class="btn-primary">Copy PR Review MD</button>
    </div>
  </header>

  <nav class="stepper-panel" aria-label="Guided story chapters">
    <div class="stepper-row">
      <div class="stepper-pills" id="stepper-pills"></div>
      <div class="step-nav">
        <button type="button" id="btn-prev">← Prev</button>
        <button type="button" id="btn-next" class="btn-primary">Next →</button>
      </div>
    </div>
    <div class="progress-track"><div class="progress-fill" id="progress-fill"></div></div>
  </nav>

  <section class="telemetry-grid">
    <div class="panel">
      <div class="panel-head">
        <span class="panel-title mono">Module Impact Graph · Click Node to Jump</span>
        <div class="legend mono">
          <span class="legend-item"><span class="legend-line" style="background:var(--cyan)"></span>import</span>
          <span class="legend-item"><span class="legend-dash"></span>test</span>
          <span class="legend-item"><span class="legend-line" style="background:var(--amber)"></span>migration</span>
        </div>
      </div>
      <div class="graph-wrap" id="graph-wrap"></div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <span class="panel-title mono">Risk &amp; Attention Heatmap (0–100)</span>
        <span class="mono" style="font-size:10px;color:var(--ink-mute)" id="hm-count"></span>
      </div>
      <div class="heatmap-body" id="heatmap-body"></div>
    </div>
  </section>

  <section class="workspace-grid">
    <main id="chapter-stage"></main>

    <aside class="rail-stack">
      <div class="panel">
        <div class="panel-head">
          <span class="panel-title mono">Reviewer Checklist</span>
          <button type="button" id="btn-reset-chk" style="padding:2px 7px;font-size:10px">Reset</button>
        </div>
        <div class="checklist-body">
          <div class="chk-progress mono">
            <span id="chk-count">0 / 0 reviewed</span>
            <span id="chk-pct">0%</span>
          </div>
          <div class="chk-bar"><div class="chk-bar-fill" id="chk-bar-fill"></div></div>
          <div id="checklist-items" style="display:flex;flex-direction:column;gap:6px"></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <span class="panel-title mono">Risk Findings</span>
          <div class="filter-row" id="finding-filters">
            <button type="button" data-sev="all" class="active">All</button>
            <button type="button" data-sev="high">High+</button>
            <button type="button" data-sev="medium">Med+</button>
          </div>
        </div>
        <div class="digest-body" id="findings-digest"></div>
      </div>
    </aside>
  </section>

  <footer class="footer-note mono">
    <span>prstoryboard v${escapeHtml(report.meta.toolVersion)} · 100% local static analysis · zero cloud / zero API keys</span>
    <span>Keys: <span class="kbd">←</span> <span class="kbd">→</span> chapter · <span class="kbd">V</span> split/unified · <span class="kbd">A</span> all chapters · <span class="kbd">T</span> theme</span>
  </footer>
</div>

<div class="toast mono" id="toast"></div>

<div class="modal-backdrop" id="md-modal" role="dialog" aria-modal="true" aria-label="Markdown PR Review">
  <div class="modal-box">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <span class="panel-title mono">Copy PR Review Markdown</span>
      <button type="button" id="btn-close-modal">Close</button>
    </div>
    <textarea id="md-textarea" readonly></textarea>
    <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" id="btn-select-md" class="btn-primary">Select All</button>
    </div>
  </div>
</div>

<script id="prstoryboard-data" type="application/json">${embeddedData}</script>
<script>
${buildClientScript()}
</script>
</body>
</html>
`;
}

function buildClientScript(): string {
  return `(function () {
  var DATA = JSON.parse(document.getElementById('prstoryboard-data').textContent || '{}');
  var chapters = DATA.chapters || [];
  var allFiles = DATA.files || [];
  var allFindings = DATA.findings || [];
  var checklist = DATA.checklist || [];
  var graph = DATA.graph || { width: 640, height: 220, nodes: [], edges: [] };
  var meta = DATA.meta || {};

  function hashKey(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  var storagePrefix = 'prstoryboard:' + hashKey((meta.title || '') + '|' + allFiles.map(function (f) { return f.file.path; }).join(','));
  var chkState = {};
  try {
    chkState = JSON.parse(localStorage.getItem(storagePrefix + ':chk') || '{}') || {};
  } catch (e) {
    chkState = {};
  }

  var params = new URLSearchParams(window.location.search);
  var state = {
    chapterIndex: 0,
    showAll: params.get('view') === 'all',
    diffMode: params.get('mode') === 'split' ? 'split' : 'unified',
    sevFilter: 'all',
    selectedNodeId: null,
    collapsedFiles: {},
    theme: 'dark'
  };

  var qCh = parseInt(params.get('chapter') || '', 10);
  if (!isNaN(qCh) && qCh >= 1 && qCh <= chapters.length) {
    state.chapterIndex = qCh - 1;
  }

  try {
    var savedTheme = localStorage.getItem('prstoryboard:theme');
    if (params.get('theme') === 'light' || params.get('theme') === 'dark') {
      state.theme = params.get('theme');
    } else if (savedTheme === 'light' || savedTheme === 'dark') {
      state.theme = savedTheme;
    }
  } catch (e) {}

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var btn = document.getElementById('btn-theme');
    if (btn) btn.textContent = state.theme === 'dark' ? 'Theme: Blueprint' : 'Theme: Vellum';
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function riskColorVar(level) {
    if (level === 'critical') return 'var(--rose)';
    if (level === 'high') return 'var(--amber)';
    if (level === 'medium') return 'var(--cyan)';
    return 'var(--emerald)';
  }

  function riskHex(level) {
    if (state.theme === 'light') {
      if (level === 'critical') return '#be123c';
      if (level === 'high') return '#b45309';
      if (level === 'medium') return '#0284c7';
      return '#047857';
    }
    if (level === 'critical') return '#f43f5e';
    if (level === 'high') return '#f59e0b';
    if (level === 'medium') return '#38bdf8';
    return '#34d399';
  }

  function formatInlineCode(val) {
    return esc(val).replace(/\`([^\`]+)\`/g, '<code class="mono">$1</code>');
  }

  function highlightLine(raw, lang) {
    if (!raw) return '&nbsp;';
    if (lang === 'md' || lang === 'text' || lang === 'lock') return esc(raw);
    var re = /(\\/\\/.*$|#.*$|-- .*$|'(?:\\\\.|[^'\\\\])*'|"(?:\\\\.|[^"\\\\])*"|\`(?:\\\\.|[^\`\\\\])*\`|\\b(?:export|import|from|function|async|await|return|const|let|var|if|else|for|while|type|interface|class|extends|new|throw|try|catch|def|pub|fn|struct|enum|trait|SELECT|FROM|WHERE|CREATE|TABLE|ALTER|ADD|DROP|COLUMN|INDEX|NOT|NULL|DEFAULT|PRIMARY|KEY|true|false|null|undefined)\\b|\\b\\d+(?:\\.\\d+)?\\b)/gm;
    var out = '';
    var last = 0;
    var m;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > last) out += esc(raw.slice(last, m.index));
      var tok = m[0];
      var cls = 'tk-kw';
      if (tok.indexOf('//') === 0 || tok.indexOf('#') === 0 || tok.indexOf('-- ') === 0) {
        cls = 'tk-cmt';
      } else if (tok.charAt(0) === "'" || tok.charAt(0) === '"' || tok.charAt(0) === '\`') {
        cls = 'tk-str';
      } else if (/^\\d/.test(tok)) {
        cls = 'tk-num';
      }
      out += '<span class="' + cls + '">' + esc(tok) + '</span>';
      last = m.index + tok.length;
    }
    if (last < raw.length) out += esc(raw.slice(last));
    return out;
  }

  function showToast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function renderHeader() {
    document.getElementById('source-label').textContent = meta.sourceLabel || '';
    document.getElementById('pr-summary').textContent = DATA.summary || '';
    var r = 20;
    var circ = Math.PI * r;
    var score = Math.max(0, Math.min(100, meta.overallRiskScore || 0));
    var dash = Math.round((score / 100) * circ);
    var color = riskHex(meta.overallRiskLevel || 'low');

    var kpi = document.getElementById('kpi-cluster');
    kpi.innerHTML =
      '<div class="gauge-card">' +
        '<svg width="52" height="32" viewBox="0 0 52 32" aria-hidden="true">' +
          '<path d="M 6 26 A ' + r + ' ' + r + ' 0 0 1 46 26" fill="none" stroke="var(--border-strong)" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M 6 26 A ' + r + ' ' + r + ' 0 0 1 46 26" fill="none" stroke="' + color + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + dash + ' ' + Math.round(circ) + '"/>' +
          '<text x="26" y="25" text-anchor="middle" fill="' + color + '" font-size="11" font-weight="700" class="mono">' + score + '</text>' +
        '</svg>' +
        '<div>' +
          '<div class="mono" style="font-size:9.5px;color:var(--ink-mute);font-weight:700">RISK SCORE</div>' +
          '<div class="mono" style="font-size:12.5px;font-weight:700;color:' + color + '">' + esc((meta.overallRiskLevel || 'low').toUpperCase()) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="kpi-mini"><span class="k-lbl mono">Est. Time</span><span class="k-val mono cyan-ink">~' + esc(meta.estimatedMinutes || 0) + 'm</span></div>' +
      '<div class="kpi-mini"><span class="k-lbl mono">Files</span><span class="k-val mono">' + esc(meta.totalFiles || 0) + '</span></div>' +
      '<div class="kpi-mini"><span class="k-lbl mono">Churn</span><span class="k-val mono"><span class="add-ink">+' + esc(meta.totalAdditions || 0) + '</span> <span class="del-ink">-' + esc(meta.totalDeletions || 0) + '</span></span></div>' +
      '<div class="kpi-mini"><span class="k-lbl mono">Findings</span><span class="k-val mono ' + (allFindings.length > 0 ? 'amber-ink' : 'add-ink') + '">' + esc(allFindings.length) + '</span></div>';
  }

  function renderStepper() {
    var wrap = document.getElementById('stepper-pills');
    var html = '';
    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      var active = !state.showAll && i === state.chapterIndex;
      html +=
        '<button type="button" class="step-btn' + (active ? ' active' : '') + '" data-ch-idx="' + i + '">' +
          '<span class="s-code mono">' + esc(ch.code) + '</span>' +
          '<span class="risk-dot dot-' + esc(ch.riskLevel) + '"></span>' +
          '<span>' + esc(ch.title.split('&')[0].trim()) + '</span>' +
          '<span class="s-cnt mono">' + ch.files.length + '</span>' +
        '</button>';
    }
    html += '<button type="button" class="step-btn' + (state.showAll ? ' active' : '') + '" data-ch-all="1">All (' + allFiles.length + ')</button>';
    wrap.innerHTML = html;

    var prevBtn = document.getElementById('btn-prev');
    var nextBtn = document.getElementById('btn-next');
    prevBtn.disabled = state.showAll || state.chapterIndex <= 0 || chapters.length === 0;
    nextBtn.disabled = state.showAll || state.chapterIndex >= chapters.length - 1 || chapters.length === 0;

    var pct = chapters.length === 0 ? 0 : (state.showAll ? 100 : Math.round(((state.chapterIndex + 1) / chapters.length) * 100));
    document.getElementById('progress-fill').style.width = pct + '%';

    var btns = wrap.querySelectorAll('button');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-ch-all')) {
          state.showAll = true;
        } else {
          state.showAll = false;
          state.chapterIndex = parseInt(b.getAttribute('data-ch-idx') || '0', 10);
        }
        renderStepper();
        renderChapters();
        renderHeatmap();
      });
    });
  }

  function renderGraph() {
    var wrap = document.getElementById('graph-wrap');
    if (!graph.nodes || graph.nodes.length === 0) {
      wrap.innerHTML = '<div class="mono" style="color:var(--ink-mute);font-size:12px">No changed modules to graph.</div>';
      return;
    }

    var nodeById = {};
    graph.nodes.forEach(function (n) { nodeById[n.id] = n; });

    var connected = {};
    if (state.selectedNodeId) {
      connected[state.selectedNodeId] = true;
      graph.edges.forEach(function (e) {
        if (e.from === state.selectedNodeId || e.to === state.selectedNodeId) {
          connected[e.from] = true;
          connected[e.to] = true;
        }
      });
    }

    var chLabels = {};
    graph.nodes.forEach(function (n) {
      if (chLabels[n.chapter] === undefined) chLabels[n.chapter] = n.x + 82;
    });

    var svg = '<svg viewBox="0 0 ' + graph.width + ' ' + graph.height + '" role="img" aria-label="Module impact graph">';
    svg += '<defs>' +
      '<marker id="arr-import" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="' + (state.theme === 'light' ? '#0284c7' : '#38bdf8') + '"/></marker>' +
      '<marker id="arr-test" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="' + (state.theme === 'light' ? '#047857' : '#34d399') + '"/></marker>' +
      '<marker id="arr-mig" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="' + (state.theme === 'light' ? '#b45309' : '#f59e0b') + '"/></marker>' +
    '</defs>';

    // Chapter column headers
    Object.keys(chLabels).forEach(function (chId) {
      svg += '<text x="' + chLabels[chId] + '" y="18" text-anchor="middle" fill="var(--ink-mute)" font-size="9.5" font-weight="700" letter-spacing="1" class="mono">' + esc(chId.toUpperCase()) + '</text>';
    });

    // Edges
    graph.edges.forEach(function (e) {
      var a = nodeById[e.from];
      var b = nodeById[e.to];
      if (!a || !b) return;
      var sameCol = Math.abs(a.x - b.x) < 10;
      var x1, y1, x2, y2, d;
      if (sameCol) {
        x1 = a.x + 164;
        y1 = a.y + 24;
        x2 = b.x + 164;
        y2 = b.y + 24;
        d = 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + 32) + ' ' + y1 + ', ' + (x2 + 32) + ' ' + y2 + ', ' + x2 + ' ' + y2;
      } else if (a.x < b.x) {
        x1 = a.x + 164;
        y1 = a.y + 24;
        x2 = b.x;
        y2 = b.y + 24;
        var mx = Math.round((x1 + x2) / 2);
        d = 'M ' + x1 + ' ' + y1 + ' C ' + mx + ' ' + y1 + ', ' + mx + ' ' + y2 + ', ' + x2 + ' ' + y2;
      } else {
        x1 = a.x;
        y1 = a.y + 24;
        x2 = b.x + 164;
        y2 = b.y + 24;
        var mx2 = Math.round((x1 + x2) / 2);
        d = 'M ' + x1 + ' ' + y1 + ' C ' + mx2 + ' ' + y1 + ', ' + mx2 + ' ' + y2 + ', ' + x2 + ' ' + y2;
      }
      var stroke = e.kind === 'test-covers' ? 'var(--emerald)' : e.kind === 'migration-feeds' ? 'var(--amber)' : 'var(--cyan)';
      var marker = e.kind === 'test-covers' ? 'url(#arr-test)' : e.kind === 'migration-feeds' ? 'url(#arr-mig)' : 'url(#arr-import)';
      var dash = e.kind === 'test-covers' ? ' stroke-dasharray="5 3"' : '';
      var isLit = !state.selectedNodeId || (e.from === state.selectedNodeId || e.to === state.selectedNodeId);
      svg += '<path class="g-edge' + (isLit ? '' : ' dimmed') + '" d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + (isLit && state.selectedNodeId ? 2.4 : 1.7) + '"' + dash + ' marker-end="' + marker + '"/>';
    });

    // Nodes
    graph.nodes.forEach(function (n) {
      var c = riskHex(n.riskLevel);
      var isLit = !state.selectedNodeId || connected[n.id];
      var isSel = state.selectedNodeId === n.id;
      svg += '<g class="g-node' + (isLit ? '' : ' dimmed') + '" data-node-id="' + esc(n.id) + '">' +
        '<title>' + esc(n.path) + ' (risk ' + n.riskScore + ' ' + esc(n.riskLevel) + ', +' + n.additions + '/-' + n.deletions + ')</title>' +
        '<rect x="' + n.x + '" y="' + n.y + '" width="164" height="48" rx="6" fill="var(--bg-panel)" stroke="' + c + '" stroke-width="' + (isSel ? 2.5 : 1.4) + '"/>' +
        '<circle cx="' + (n.x + 12) + '" cy="' + (n.y + 18) + '" r="3.5" fill="' + c + '"/>' +
        '<text x="' + (n.x + 22) + '" y="' + (n.y + 21) + '" fill="var(--ink)" font-size="10.2" font-weight="600" class="mono">' + esc(n.label.slice(0, 21)) + '</text>' +
        '<text x="' + (n.x + 12) + '" y="' + (n.y + 38) + '" fill="var(--ink-mute)" font-size="9.5" class="mono">#' + n.orderIndex + ' · +' + n.additions + '/-' + n.deletions + ' · ' + n.riskScore + '</text>' +
      '</g>';
    });

    svg += '</svg>';
    wrap.innerHTML = svg;

    wrap.querySelectorAll('.g-node').forEach(function (el) {
      el.addEventListener('mouseenter', function () {
        state.selectedNodeId = el.getAttribute('data-node-id');
        highlightGraph(el.getAttribute('data-node-id'));
      });
      el.addEventListener('mouseleave', function () {
        state.selectedNodeId = null;
        highlightGraph(null);
      });
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-node-id');
        jumpToFileById(id);
      });
    });
  }

  function highlightGraph(focusId) {
    var wrap = document.getElementById('graph-wrap');
    if (!wrap) return;
    var connected = {};
    if (focusId) {
      connected[focusId] = true;
      graph.edges.forEach(function (e) {
        if (e.from === focusId || e.to === focusId) {
          connected[e.from] = true;
          connected[e.to] = true;
        }
      });
    }
    wrap.querySelectorAll('.g-node').forEach(function (node) {
      var id = node.getAttribute('data-node-id');
      if (!focusId || connected[id]) node.classList.remove('dimmed');
      else node.classList.add('dimmed');
    });
    wrap.querySelectorAll('.g-edge').forEach(function (edge, idx) {
      var e = graph.edges[idx];
      if (!focusId || (e && (e.from === focusId || e.to === focusId))) edge.classList.remove('dimmed');
      else edge.classList.add('dimmed');
    });
  }

  function renderHeatmap() {
    var body = document.getElementById('heatmap-body');
    var countEl = document.getElementById('hm-count');
    countEl.textContent = allFiles.length + ' files';
    var ranked = allFiles.slice().sort(function (a, b) { return b.riskScore - a.riskScore; });
    var activeCh = chapters[state.chapterIndex];
    var html = '';
    ranked.forEach(function (fa) {
      var color = riskHex(fa.riskLevel);
      var isInCh = !state.showAll && activeCh && fa.chapter === activeCh.id;
      html += '<button type="button" class="hm-row' + (isInCh ? ' is-active' : '') + '" data-jump-id="' + esc(fa.file.id) + '" title="' + esc(fa.file.path) + '">' +
        '<span class="hm-path mono">' + esc(fa.file.path) + '</span>' +
        '<span class="hm-bar"><span class="hm-fill" style="width:' + Math.max(4, fa.riskScore) + '%;background:' + color + '"></span></span>' +
        '<span class="hm-score mono" style="color:' + color + '">' + fa.riskScore + '</span>' +
      '</button>';
    });
    body.innerHTML = html || '<div class="mono" style="color:var(--ink-mute);font-size:11px">No files.</div>';
    body.querySelectorAll('.hm-row').forEach(function (btn) {
      btn.addEventListener('click', function () {
        jumpToFileById(btn.getAttribute('data-jump-id'));
      });
    });
  }

  function buildUnifiedTable(file) {
    var rows = '';
    file.hunks.forEach(function (h) {
      rows += '<tr class="hunk-row"><td colspan="4">' + esc(h.header) + '</td></tr>';
      h.lines.forEach(function (ln) {
        var rCls = ln.kind === 'add' ? 'add-row' : ln.kind === 'delete' ? 'del-row' : '';
        var sig = ln.kind === 'add' ? '+' : ln.kind === 'delete' ? '-' : ln.kind === 'meta' ? '\\\\' : ' ';
        var oNum = ln.oldLine == null ? '' : ln.oldLine;
        var nNum = ln.newLine == null ? '' : ln.newLine;
        rows += '<tr class="' + rCls + '">' +
          '<td class="ln">' + oNum + '</td>' +
          '<td class="ln">' + nNum + '</td>' +
          '<td class="sig">' + sig + '</td>' +
          '<td class="code-cell">' + highlightLine(ln.content, file.language) + '</td>' +
        '</tr>';
      });
    });
    return '<table class="diff-table"><colgroup><col style="width:44px"><col style="width:44px"><col style="width:20px"><col></colgroup><tbody>' + rows + '</tbody></table>';
  }

  function buildSplitTable(file) {
    var rows = '';
    file.hunks.forEach(function (h) {
      rows += '<tr class="hunk-row"><td colspan="4">' + esc(h.header) + '</td></tr>';
      var lines = h.lines;
      var i = 0;
      while (i < lines.length) {
        var ln = lines[i];
        if (ln.kind === 'context' || ln.kind === 'meta') {
          var lTxt = highlightLine(ln.content, file.language);
          rows += '<tr>' +
            '<td class="ln">' + (ln.oldLine == null ? '' : ln.oldLine) + '</td>' +
            '<td class="code-cell">' + lTxt + '</td>' +
            '<td class="ln split-mid">' + (ln.newLine == null ? '' : ln.newLine) + '</td>' +
            '<td class="code-cell">' + lTxt + '</td>' +
          '</tr>';
          i++;
        } else if (ln.kind === 'delete' || ln.kind === 'add') {
          var dels = [];
          var adds = [];
          while (i < lines.length && lines[i].kind === 'delete') { dels.push(lines[i]); i++; }
          while (i < lines.length && lines[i].kind === 'add') { adds.push(lines[i]); i++; }
          var pairCount = Math.max(dels.length, adds.length);
          for (var p = 0; p < pairCount; p++) {
            var d = dels[p];
            var a = adds[p];
            rows += '<tr>' +
              '<td class="ln ' + (d ? 'ln-del' : 'split-empty') + '">' + (d && d.oldLine != null ? d.oldLine : '') + '</td>' +
              '<td class="code-cell ' + (d ? 'del-cell' : 'split-empty') + '">' + (d ? highlightLine(d.content, file.language) : '&nbsp;') + '</td>' +
              '<td class="ln split-mid ' + (a ? 'ln-add' : 'split-empty') + '">' + (a && a.newLine != null ? a.newLine : '') + '</td>' +
              '<td class="code-cell ' + (a ? 'add-cell' : 'split-empty') + '">' + (a ? highlightLine(a.content, file.language) : '&nbsp;') + '</td>' +
            '</tr>';
          }
        } else {
          i++;
        }
      }
    });
    return '<table class="diff-table"><colgroup><col style="width:42px"><col style="width:calc(50% - 42px)"><col style="width:42px"><col style="width:calc(50% - 42px)"></colgroup><tbody>' + rows + '</tbody></table>';
  }

  function renderFileCard(fa) {
    var f = fa.file;
    var collapsed = Boolean(state.collapsedFiles[f.id]);
    var kindLabel = f.kind === 'added' ? 'ADD' : f.kind === 'deleted' ? 'DEL' : f.kind === 'renamed' ? 'REN' : 'MOD';
    var kindCls = f.kind === 'added' ? 'kind-added' : f.kind === 'deleted' ? 'kind-deleted' : f.kind === 'renamed' ? 'kind-renamed' : 'kind-modified';

    var symsHtml = '';
    if (f.symbols && f.symbols.length > 0) {
      symsHtml = '<div class="sym-strip mono">' + f.symbols.slice(0, 8).map(function (s) {
        var prefix = s.change === 'added' ? '+' : s.change === 'removed' ? '-' : '~';
        return '<span class="sym-chip sym-' + esc(s.change) + '">' + prefix + ' ' + esc(s.kind) + ' ' + esc(s.name) + '</span>';
      }).join('') + '</div>';
    }

    var findingsHtml = '';
    if (fa.findings && fa.findings.length > 0) {
      findingsHtml = '<div class="finding-strip">' + fa.findings.map(function (rf) {
        var lnStr = rf.line ? ' · L' + rf.line : '';
        return '<div class="finding-alert sev-' + esc(rf.severity) + '">' +
          '<span class="risk-badge risk-' + esc(rf.severity) + '">' + esc(rf.severity) + '</span>' +
          '<div><strong>' + esc(rf.title) + '<span class="mono" style="color:var(--ink-mute);font-weight:400">' + esc(lnStr) + '</span></strong>' +
          '<div class="fa-detail">' + formatInlineCode(rf.detail) + '</div></div>' +
        '</div>';
      }).join('') + '</div>';
    }

    var diffHtml = '';
    if (!collapsed) {
      if (f.isBinary) {
        diffHtml = '<div class="mono" style="padding:16px;color:var(--ink-mute);font-size:12px">Binary file changed — inspect outside text diff viewer.</div>';
      } else if (!f.hunks || f.hunks.length === 0) {
        diffHtml = '<div class="mono" style="padding:16px;color:var(--ink-mute);font-size:12px">File metadata / rename change without textual hunks.</div>';
      } else {
        diffHtml = '<div class="diff-scroll">' + (state.diffMode === 'split' ? buildSplitTable(f) : buildUnifiedTable(f)) + '</div>';
      }
    }

    return '<article class="file-card" id="card-' + esc(f.id) + '">' +
      '<div class="file-head">' +
        '<div class="file-id-group">' +
          '<span class="file-order mono">#' + String(fa.orderIndex).padStart(2, '0') + '</span>' +
          '<span class="kind-pill mono ' + kindCls + '">' + kindLabel + '</span>' +
          '<span class="file-path mono">' + esc(f.path) + '</span>' +
          (f.oldPath ? '<span class="mono" style="font-size:10.5px;color:var(--ink-mute)">← ' + esc(f.oldPath) + '</span>' : '') +
        '</div>' +
        '<div class="file-stats mono">' +
          '<span class="add-ink">+' + f.additions + '</span>' +
          '<span class="del-ink">-' + f.deletions + '</span>' +
          '<span class="risk-badge risk-' + esc(fa.riskLevel) + '">' + fa.riskScore + ' ' + esc(fa.riskLevel) + '</span>' +
          '<span style="color:var(--ink-mute)">~' + fa.reviewMinutes + 'm</span>' +
          '<button type="button" class="btn-toggle-file" data-file-id="' + esc(f.id) + '" style="padding:2px 7px;font-size:10.5px">' + (collapsed ? 'Expand' : 'Collapse') + '</button>' +
        '</div>' +
      '</div>' +
      symsHtml +
      findingsHtml +
      diffHtml +
    '</article>';
  }

  function renderChapters() {
    var stage = document.getElementById('chapter-stage');
    if (chapters.length === 0) {
      stage.innerHTML = '<div class="empty-state mono">No diff hunks detected. Run <code>prstoryboard --demo</code> or pass a valid git range / .patch file.</div>';
      return;
    }

    var list = state.showAll ? chapters : [chapters[state.chapterIndex]];
    var html = '';
    list.forEach(function (ch) {
      html += '<section class="chapter-block" id="chapter-' + esc(ch.id) + '">' +
        '<div class="chapter-banner">' +
          '<div style="min-width:0">' +
            '<div class="ch-head-line">' +
              '<span class="ch-code-pill mono">' + esc(ch.code) + '</span>' +
              '<h2 class="ch-title">' + esc(ch.title) + '</h2>' +
              '<span class="risk-badge risk-' + esc(ch.riskLevel) + '">' + esc(ch.riskLevel) + ' · ' + ch.riskScore + '</span>' +
            '</div>' +
            '<p class="ch-why">' + esc(ch.why) + '</p>' +
          '</div>' +
          '<div class="ch-meta-bar mono">' +
            '<span style="font-size:11px;color:var(--ink-mute)">~' + ch.reviewMinutes + 'm · <span class="add-ink">+' + ch.additions + '</span>/<span class="del-ink">-' + ch.deletions + '</span></span>' +
            '<div class="mode-switch">' +
              '<button type="button" data-diff-mode="unified" class="' + (state.diffMode === 'unified' ? 'active' : '') + '">Unified</button>' +
              '<button type="button" data-diff-mode="split" class="' + (state.diffMode === 'split' ? 'active' : '') + '">Split</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        ch.files.map(renderFileCard).join('') +
      '</section>';
    });
    stage.innerHTML = html;

    stage.querySelectorAll('[data-diff-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.diffMode = btn.getAttribute('data-diff-mode');
        renderChapters();
      });
    });
    stage.querySelectorAll('.btn-toggle-file').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-file-id');
        state.collapsedFiles[id] = !state.collapsedFiles[id];
        renderChapters();
      });
    });
  }

  function renderChecklist() {
    var wrap = document.getElementById('checklist-items');
    var doneCount = 0;
    checklist.forEach(function (item) {
      if (chkState[item.id]) doneCount++;
    });
    var pct = checklist.length === 0 ? 0 : Math.round((doneCount / checklist.length) * 100);
    document.getElementById('chk-count').textContent = doneCount + ' / ' + checklist.length + ' reviewed';
    document.getElementById('chk-pct').textContent = pct + '%';
    document.getElementById('chk-bar-fill').style.width = pct + '%';

    wrap.innerHTML = checklist.map(function (item) {
      var checked = Boolean(chkState[item.id]);
      return '<label class="chk-item' + (checked ? ' done' : '') + '">' +
        '<input type="checkbox" data-chk-id="' + esc(item.id) + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="chk-text"><span class="prio-pill prio-' + esc(item.priority) + ' mono">' + esc(item.priority) + '</span>' + esc(item.text) + '</span>' +
      '</label>';
    }).join('');

    wrap.querySelectorAll('input[type="checkbox"]').forEach(function (input) {
      input.addEventListener('change', function () {
        var id = input.getAttribute('data-chk-id');
        chkState[id] = input.checked;
        try { localStorage.setItem(storagePrefix + ':chk', JSON.stringify(chkState)); } catch (e) {}
        renderChecklist();
      });
    });
  }

  function renderFindingsDigest() {
    var wrap = document.getElementById('findings-digest');
    var list = allFindings.filter(function (f) {
      if (state.sevFilter === 'high') return f.severity === 'critical' || f.severity === 'high';
      if (state.sevFilter === 'medium') return f.severity !== 'low';
      return true;
    });
    if (list.length === 0) {
      wrap.innerHTML = '<div class="mono" style="font-size:11px;color:var(--ink-mute)">No findings match this filter.</div>';
      return;
    }
    wrap.innerHTML = list.map(function (f) {
      var loc = f.filePath ? f.filePath + (f.line ? ':' + f.line : '') : 'PR-level';
      return '<button type="button" class="digest-item" data-find-path="' + esc(f.filePath || '') + '">' +
        '<div class="digest-top"><span class="risk-badge risk-' + esc(f.severity) + '">' + esc(f.severity) + '</span><span class="digest-file mono">' + esc(loc) + '</span></div>' +
        '<div style="font-weight:600">' + esc(f.title) + '</div>' +
      '</button>';
    }).join('');

    wrap.querySelectorAll('.digest-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.getAttribute('data-find-path');
        if (!p) return;
        var fa = allFiles.find(function (x) { return x.file.path === p; });
        if (fa) jumpToFileById(fa.file.id);
      });
    });
  }

  function jumpToFileById(fileId) {
    var fa = allFiles.find(function (x) { return x.file.id === fileId; });
    if (!fa) return;
    var chIdx = chapters.findIndex(function (c) { return c.id === fa.chapter; });
    if (chIdx >= 0 && !state.showAll) {
      state.chapterIndex = chIdx;
    }
    state.collapsedFiles[fileId] = false;
    renderStepper();
    renderChapters();
    renderHeatmap();
    var card = document.getElementById('card-' + fileId);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('pulse');
      setTimeout(function () { card.classList.remove('pulse'); }, 1200);
    }
  }

  function buildReviewMarkdown() {
    var nl = String.fromCharCode(10);
    var out = [];
    out.push('### PR Storyboard Review — ' + (meta.title || 'Untitled'));
    out.push('');
    out.push('**Risk:** \`' + (meta.overallRiskScore || 0) + '/100 (' + (meta.overallRiskLevel || 'low').toUpperCase() + ')\` · **Est. Time:** \`~' + (meta.estimatedMinutes || 0) + 'm\` · **Churn:** \`+' + (meta.totalAdditions || 0) + '/-' + (meta.totalDeletions || 0) + '\`');
    out.push('');
    out.push('#### Checklist');
    checklist.forEach(function (item) {
      out.push('- [' + (chkState[item.id] ? 'x' : ' ') + '] **[' + item.priority.toUpperCase() + ']** ' + item.text);
    });
    if (allFindings.length > 0) {
      out.push('');
      out.push('#### Flagged Findings');
      allFindings.forEach(function (f) {
        var loc = f.filePath ? ' (\`' + f.filePath + (f.line ? ':' + f.line : '') + '\`)' : '';
        out.push('- **[' + f.severity.toUpperCase() + ']** ' + f.title + loc);
      });
    }
    out.push('');
    out.push('*Generated locally by prstoryboard v' + (meta.toolVersion || '0.1.0') + '.*');
    return out.join(nl);
  }

  function openMdModal(text) {
    var modal = document.getElementById('md-modal');
    var ta = document.getElementById('md-textarea');
    ta.value = text;
    modal.classList.add('open');
  }

  // Event wiring
  document.getElementById('btn-prev').addEventListener('click', function () {
    if (!state.showAll && state.chapterIndex > 0) {
      state.chapterIndex--;
      renderStepper();
      renderChapters();
      renderHeatmap();
    }
  });
  document.getElementById('btn-next').addEventListener('click', function () {
    if (!state.showAll && state.chapterIndex < chapters.length - 1) {
      state.chapterIndex++;
      renderStepper();
      renderChapters();
      renderHeatmap();
    }
  });
  document.getElementById('btn-theme').addEventListener('click', function () {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('prstoryboard:theme', state.theme); } catch (e) {}
    applyTheme();
    renderHeader();
    renderGraph();
    renderHeatmap();
  });
  document.getElementById('btn-reset-chk').addEventListener('click', function () {
    chkState = {};
    try { localStorage.removeItem(storagePrefix + ':chk'); } catch (e) {}
    renderChecklist();
    showToast('Checklist reset');
  });
  document.getElementById('btn-copy-md').addEventListener('click', function () {
    var md = buildReviewMarkdown();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(md).then(function () {
        showToast('Copied PR review Markdown');
      }).catch(function () {
        openMdModal(md);
      });
    } else {
      openMdModal(md);
    }
  });
  document.getElementById('btn-close-modal').addEventListener('click', function () {
    document.getElementById('md-modal').classList.remove('open');
  });
  document.getElementById('btn-select-md').addEventListener('click', function () {
    var ta = document.getElementById('md-textarea');
    ta.focus();
    ta.select();
    showToast('Markdown selected');
  });
  document.querySelectorAll('#finding-filters button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.sevFilter = btn.getAttribute('data-sev');
      document.querySelectorAll('#finding-filters button').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      renderFindingsDigest();
    });
  });

  document.addEventListener('keydown', function (ev) {
    var tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (ev.key === 'ArrowLeft' && !state.showAll && state.chapterIndex > 0) {
      state.chapterIndex--;
      renderStepper();
      renderChapters();
      renderHeatmap();
    } else if (ev.key === 'ArrowRight' && !state.showAll && state.chapterIndex < chapters.length - 1) {
      state.chapterIndex++;
      renderStepper();
      renderChapters();
      renderHeatmap();
    } else if (ev.key === 'v' || ev.key === 'V') {
      state.diffMode = state.diffMode === 'split' ? 'unified' : 'split';
      renderChapters();
    } else if (ev.key === 'a' || ev.key === 'A') {
      state.showAll = !state.showAll;
      renderStepper();
      renderChapters();
      renderHeatmap();
    } else if (ev.key === 't' || ev.key === 'T') {
      document.getElementById('btn-theme').click();
    }
  });

  applyTheme();
  renderHeader();
  renderStepper();
  renderGraph();
  renderHeatmap();
  renderChapters();
  renderChecklist();
  renderFindingsDigest();
})();`;
}
