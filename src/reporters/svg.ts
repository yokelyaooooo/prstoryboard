import type { RiskLevel, StoryboardReport } from '../types.js';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function riskColor(level: RiskLevel): string {
  switch (level) {
    case 'critical':
      return '#f43f5e';
    case 'high':
      return '#f59e0b';
    case 'medium':
      return '#38bdf8';
    default:
      return '#34d399';
  }
}

export function renderBadgeSvg(report: StoryboardReport): string {
  const level = report.meta.overallRiskLevel;
  const color = riskColor(level);
  const label = 'prstoryboard';
  const value = `risk ${report.meta.overallRiskScore} ${level} · ${report.meta.estimatedMinutes}m`;
  const leftW = 94;
  const rightW = Math.max(136, Math.round(value.length * 6.8 + 20));
  const totalW = leftW + rightW;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="22" viewBox="0 0 ${totalW} 22" role="img" aria-label="${esc(label)}: ${esc(value)}">
  <title>${esc(label)}: ${esc(value)}</title>
  <rect width="${totalW}" height="22" rx="4" fill="#070d14"/>
  <rect x="0.5" y="0.5" width="${totalW - 1}" height="21" rx="3.5" fill="none" stroke="#1e3a52"/>
  <rect x="1" y="1" width="${leftW - 1}" height="20" rx="3" fill="#0d1b2a"/>
  <rect x="${leftW}" y="1" width="${rightW - 1}" height="20" rx="3" fill="#0b1521"/>
  <rect x="${leftW}" y="1" width="3" height="20" fill="${color}"/>
  <text x="12" y="14.5" fill="#e6eef8" font-family="JetBrains Mono, Cascadia Code, monospace" font-size="10.5" font-weight="600">${esc(label)}</text>
  <circle cx="${leftW + 11}" cy="11" r="3" fill="${color}"/>
  <text x="${leftW + 19}" y="14.5" fill="${color}" font-family="JetBrains Mono, Cascadia Code, monospace" font-size="10.5" font-weight="600">${esc(value)}</text>
</svg>
`;
}

export function renderHeroCardSvg(report: StoryboardReport): string {
  const { meta, chapters, graph } = report;
  const accent = riskColor(meta.overallRiskLevel);
  const titleText =
    meta.title.length > 68 ? `${meta.title.slice(0, 66)}…` : meta.title;

  const shortChapterLabels: Record<string, string> = {
    data: 'DATA',
    core: 'CORE',
    interface: 'ROUTES',
    ui: 'UI',
    tests: 'TESTS',
    config: 'INFRA',
    docs: 'DOCS',
  };

  // Risk arc math (semicircle from -180 to 0 deg)
  const r = 46;
  const circ = Math.PI * r;
  const dash = Math.round((meta.overallRiskScore / 100) * circ);

  // Chapter pipeline strip (up to 7 chapters)
  const maxChips = Math.min(7, chapters.length);
  const chipGap = 10;
  const stripW = 632;
  const chipW = maxChips > 0 ? Math.floor((stripW - chipGap * (maxChips - 1)) / maxChips) : 80;

  const chapterChips = chapters.slice(0, maxChips).map((ch, i) => {
    const x = 56 + i * (chipW + chipGap);
    const y = 398;
    const dotColor = riskColor(ch.riskLevel);
    const shortName = shortChapterLabels[ch.id] ?? ch.title.split('&')[0].trim().toUpperCase().slice(0, 7);
    const arrow =
      i < maxChips - 1
        ? `<path d="M ${x + chipW + 1} ${y + 30} L ${x + chipW + chipGap - 1} ${y + 30}" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="1.5"/>`
        : '';
    return `<g>
      <rect x="${x}" y="${y}" width="${chipW}" height="60" rx="6" fill="#0b1724" stroke="#1e3a52" stroke-width="1"/>
      <rect x="${x}" y="${y}" width="${chipW}" height="3" rx="1.5" fill="${dotColor}"/>
      <text x="${x + 10}" y="${y + 20}" fill="#5c7d99" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="600">${esc(ch.code)}</text>
      <text x="${x + 10}" y="${y + 36}" fill="#e6eef8" font-family="Sora, Segoe UI, sans-serif" font-size="11" font-weight="700">${esc(shortName)}</text>
      <text x="${x + 10}" y="${y + 51}" fill="#8ba5be" font-family="JetBrains Mono, monospace" font-size="9">+${ch.additions}/-${ch.deletions}</text>
      <circle cx="${x + chipW - 12}" cy="${y + 16}" r="3.5" fill="${dotColor}"/>
    </g>${arrow}`;
  }).join('\n');

  // Crisp 3-column blueprint topology grid inside right schematic panel (x: 740..1136, y: 212..440)
  const gx = 740;
  const gy = 212;
  const gw = 396;
  const gh = 228;
  const displayNodes = graph.nodes.slice(0, 9);
  const cols = 3;
  const cellW = 112;
  const cellH = 40;
  const gapX = 16;
  const gapY = 22;
  const gridW = cols * cellW + (cols - 1) * gapX;
  const startX = gx + Math.round((gw - gridW) / 2);
  const startY = gy + 40;

  const miniPos = new Map<string, { x: number; y: number }>();
  displayNodes.forEach((n, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    miniPos.set(n.id, {
      x: startX + col * (cellW + gapX),
      y: startY + row * (cellH + gapY),
    });
  });

  const miniEdges = graph.edges.map((e) => {
    const a = miniPos.get(e.from);
    const b = miniPos.get(e.to);
    if (!a || !b) return '';
    const ax = a.x + Math.round(cellW / 2);
    const ay = a.y + Math.round(cellH / 2);
    const bx = b.x + Math.round(cellW / 2);
    const by = b.y + Math.round(cellH / 2);
    const mx = Math.round((ax + bx) / 2);
    const my = Math.round((ay + by) / 2) - 10;
    const stroke = e.kind === 'test-covers' ? '#34d399' : e.kind === 'migration-feeds' ? '#f59e0b' : '#38bdf8';
    const dashAttr = e.kind === 'test-covers' ? ' stroke-dasharray="4 3"' : '';
    return `<path d="M ${ax} ${ay} Q ${mx} ${my}, ${bx} ${by}" fill="none" stroke="${stroke}" stroke-opacity="0.72" stroke-width="1.6"${dashAttr}/>`;
  }).join('\n');

  const miniNodes = displayNodes.map((n) => {
    const pos = miniPos.get(n.id)!;
    const c = riskColor(n.riskLevel);
    const rawBase = n.path.split('/').pop() ?? n.label;
    const lbl = rawBase.length > 13 ? `${rawBase.slice(0, 12)}…` : rawBase;
    return `<g>
      <rect x="${pos.x}" y="${pos.y}" width="${cellW}" height="${cellH}" rx="6" fill="#0d1b2a" stroke="${c}" stroke-width="1.4"/>
      <circle cx="${pos.x + 10}" cy="${pos.y + 15}" r="2.8" fill="${c}"/>
      <text x="${pos.x + 18}" y="${pos.y + 18}" fill="#e6eef8" font-family="JetBrains Mono, monospace" font-size="9.2" font-weight="600">${esc(lbl)}</text>
      <text x="${pos.x + 10}" y="${pos.y + 32}" fill="#6e8ba6" font-family="JetBrains Mono, monospace" font-size="8.2">#${n.orderIndex} · +${n.additions}/-${n.deletions} · ${n.riskScore}</text>
    </g>`;
  }).join('\n');

  const topFindings = report.findings.slice(0, 3).map((f, i) => {
    const y = 486 + i * 22;
    const c = riskColor(f.severity);
    const text = f.title.length > 48 ? `${f.title.slice(0, 46)}…` : f.title;
    return `<g>
      <rect x="748" y="${y - 9}" width="46" height="14" rx="3" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-opacity="0.5"/>
      <text x="771" y="${y + 1.5}" text-anchor="middle" fill="${c}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${esc(f.severity.toUpperCase())}</text>
      <text x="804" y="${y + 2}" fill="#b7cadc" font-family="JetBrains Mono, monospace" font-size="10">${esc(text)}</text>
    </g>`;
  }).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="prstoryboard hero card">
  <defs>
    <pattern id="gridMinor" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#132538" stroke-width="0.6"/>
    </pattern>
    <pattern id="gridMajor" width="120" height="120" patternUnits="userSpaceOnUse">
      <rect width="120" height="120" fill="url(#gridMinor)"/>
      <path d="M 120 0 L 0 0 0 120" fill="none" stroke="#1d3852" stroke-width="1"/>
    </pattern>
    <radialGradient id="glowCyan" cx="76%" cy="18%" r="48%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#070d14" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowAmber" cx="18%" cy="88%" r="42%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#070d14" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Midnight Blueprint base -->
  <rect width="1200" height="630" fill="#070d14"/>
  <rect width="1200" height="630" fill="url(#gridMajor)"/>
  <rect width="1200" height="630" fill="url(#glowCyan)"/>
  <rect width="1200" height="630" fill="url(#glowAmber)"/>

  <!-- Drafting outer frame & corner marks -->
  <rect x="20" y="20" width="1160" height="590" rx="8" fill="none" stroke="#1e3a52" stroke-width="1.2"/>
  <path d="M 12 36 H 28 M 20 28 V 44 M 1172 36 H 1188 M 1180 28 V 44 M 12 594 H 28 M 20 586 V 602 M 1172 594 H 1188 M 1180 586 V 602" stroke="#38bdf8" stroke-opacity="0.65" stroke-width="1.3"/>

  <!-- Top drafting header bar -->
  <rect x="56" y="46" width="218" height="28" rx="4" fill="#0b1724" stroke="#38bdf8" stroke-opacity="0.5"/>
  <text x="72" y="64" fill="#38bdf8" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" letter-spacing="1.2">PRSTORYBOARD // A-01</text>
  <text x="292" y="64" fill="#5c7d99" font-family="JetBrains Mono, monospace" font-size="11">LOCAL STATIC ANALYSIS · ZERO API KEYS</text>

  <!-- Main brand mark + headline -->
  <g transform="translate(56, 108)">
    <rect x="0" y="0" width="54" height="54" rx="12" fill="#0c1b2c" stroke="#38bdf8" stroke-width="1.6"/>
    <path d="M 12 18 H 30 M 12 27 H 42 M 12 36 H 26" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="38" cy="18" r="3.8" fill="#34d399"/>
    <circle cx="36" cy="36" r="3.8" fill="#f59e0b"/>
    <text x="72" y="25" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600" letter-spacing="1.4">prstoryboard v${esc(meta.toolVersion)}</text>
    <text x="72" y="51" fill="#f1f5f9" font-family="Sora, Segoe UI, sans-serif" font-size="30" font-weight="800">Turn Any Diff Into a Guided Story</text>
  </g>

  <!-- Description & active PR title pill -->
  <text x="56" y="206" fill="#9ab0c7" font-family="Sora, Segoe UI, sans-serif" font-size="17">Logical reading order · Module impact graph · Risk heatmap · Reviewer checklist</text>

  <rect x="56" y="232" width="632" height="44" rx="6" fill="#0b1724" stroke="#1e3a52"/>
  <rect x="56" y="232" width="4" height="44" rx="2" fill="#f59e0b"/>
  <text x="74" y="259" fill="#e6eef8" font-family="JetBrains Mono, monospace" font-size="13">${esc(titleText)}</text>

  <!-- KPI strip -->
  <g transform="translate(56, 298)">
    <rect x="0" y="0" width="148" height="68" rx="6" fill="#0b1724" stroke="#1e3a52"/>
    <text x="14" y="24" fill="#5c7d99" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">FILES / HUNKS</text>
    <text x="14" y="52" fill="#f1f5f9" font-family="JetBrains Mono, monospace" font-size="24" font-weight="700">${meta.totalFiles} / ${meta.totalHunks}</text>

    <rect x="161" y="0" width="166" height="68" rx="6" fill="#0b1724" stroke="#1e3a52"/>
    <text x="175" y="24" fill="#5c7d99" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">DIFF CHURN</text>
    <text x="175" y="52" fill="#34d399" font-family="JetBrains Mono, monospace" font-size="22" font-weight="700">+${meta.totalAdditions}</text>
    <text x="242" y="52" fill="#f43f5e" font-family="JetBrains Mono, monospace" font-size="22" font-weight="700">-${meta.totalDeletions}</text>

    <rect x="340" y="0" width="140" height="68" rx="6" fill="#0b1724" stroke="#1e3a52"/>
    <text x="354" y="24" fill="#5c7d99" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">REVIEW TIME</text>
    <text x="354" y="52" fill="#38bdf8" font-family="JetBrains Mono, monospace" font-size="24" font-weight="700">~${meta.estimatedMinutes}m</text>

    <rect x="493" y="0" width="139" height="68" rx="6" fill="#0b1724" stroke="${accent}" stroke-opacity="0.7"/>
    <text x="507" y="24" fill="#5c7d99" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">RISK LEVEL</text>
    <text x="507" y="52" fill="${accent}" font-family="JetBrains Mono, monospace" font-size="22" font-weight="700">${meta.overallRiskScore} ${esc(meta.overallRiskLevel.toUpperCase().slice(0, 4))}</text>
  </g>

  <!-- Chapter pipeline label + cards -->
  <text x="56" y="388" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" letter-spacing="1">READING ORDER PIPELINE (${chapters.length} CHAPTERS)</text>
  ${chapterChips}

  <!-- Right Blueprint Schematic Panel -->
  <rect x="722" y="46" width="424" height="516" rx="10" fill="#09131f" stroke="#1e3a52" stroke-width="1.3"/>
  <path d="M 722 86 H 1146" stroke="#1e3a52" stroke-width="1"/>
  <text x="744" y="71" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" letter-spacing="1">RISK GAUGE &amp; IMPACT GRAPH</text>
  <circle cx="1122" cy="66" r="4" fill="${accent}"/>

  <!-- Risk Gauge Arc -->
  <g transform="translate(812, 178)">
    <path d="M -${r} 0 A ${r} ${r} 0 0 1 ${r} 0" fill="none" stroke="#1b2d42" stroke-width="10" stroke-linecap="round"/>
    <path d="M -${r} 0 A ${r} ${r} 0 0 1 ${r} 0" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${dash} ${Math.round(circ)}"/>
    <text x="0" y="-12" text-anchor="middle" fill="#f1f5f9" font-family="JetBrains Mono, monospace" font-size="24" font-weight="700">${meta.overallRiskScore}</text>
    <text x="0" y="7" text-anchor="middle" fill="${accent}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${esc(meta.overallRiskLevel.toUpperCase())}</text>
  </g>
  <g transform="translate(888, 122)">
    <text x="0" y="14" fill="#9ab0c7" font-family="JetBrains Mono, monospace" font-size="11">FINDINGS: <tspan fill="#f1f5f9" font-weight="700">${report.findings.length}</tspan></text>
    <text x="0" y="34" fill="#9ab0c7" font-family="JetBrains Mono, monospace" font-size="11">LINKS: <tspan fill="#38bdf8" font-weight="700">${graph.edges.length} edges</tspan></text>
    <text x="0" y="54" fill="#9ab0c7" font-family="JetBrains Mono, monospace" font-size="11">PR SIZE: <tspan fill="#f59e0b" font-weight="700">${esc(meta.prSizeLabel)}</tspan></text>
  </g>

  <!-- Mini impact graph frame -->
  <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="6" fill="#070f18" stroke="#162d44"/>
  <text x="${gx + 12}" y="${gy + 16}" fill="#4f6d88" font-family="JetBrains Mono, monospace" font-size="9">MODULE TOPOLOGY · IMPORT / TEST / MIGRATION</text>
  ${miniEdges}
  ${miniNodes}

  <!-- Top findings strip -->
  <text x="748" y="466" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" letter-spacing="1">FLAGGED SIGNALS</text>
  ${topFindings}

  <!-- Footer strip -->
  <line x1="56" y1="538" x2="688" y2="538" stroke="#1e3a52"/>
  <text x="56" y="566" fill="#64839f" font-family="JetBrains Mono, monospace" font-size="11.5">ZERO CLOUD  ·  ZERO RUNTIME DEPS  ·  NODE &gt;= 20  ·  MIT</text>
  <rect x="56" y="492" width="268" height="32" rx="5" fill="#0c1b2c" stroke="#38bdf8" stroke-opacity="0.55"/>
  <text x="72" y="512" fill="#38bdf8" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">$ npx prstoryboard --demo</text>
  <text x="1146" y="592" text-anchor="end" fill="#4f6d88" font-family="JetBrains Mono, monospace" font-size="10">source: ${esc(meta.sourceLabel.slice(0, 36))}</text>
</svg>
`;
}
