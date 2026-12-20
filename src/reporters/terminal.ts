import type { RiskLevel, StoryboardReport } from '../types.js';

interface Colors {
  reset: string;
  bold: string;
  dim: string;
  cyan: string;
  amber: string;
  emerald: string;
  rose: string;
  slate: string;
}

function makeColors(enabled: boolean): Colors {
  if (!enabled) {
    return {
      reset: '',
      bold: '',
      dim: '',
      cyan: '',
      amber: '',
      emerald: '',
      rose: '',
      slate: '',
    };
  }
  return {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    cyan: '\x1b[36m',
    amber: '\x1b[33m',
    emerald: '\x1b[32m',
    rose: '\x1b[31m',
    slate: '\x1b[90m',
  };
}

function riskAnsi(level: RiskLevel, c: Colors): string {
  switch (level) {
    case 'critical':
      return c.rose;
    case 'high':
      return c.amber;
    case 'medium':
      return c.cyan;
    default:
      return c.emerald;
  }
}

function heatBar(score: number, width = 10): string {
  const filled = Math.max(0, Math.min(width, Math.round((score / 100) * width)));
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

export function renderTerminalReport(
  report: StoryboardReport,
  options: { color?: boolean } = {},
): string {
  const useColor = options.color ?? true;
  const c = makeColors(useColor);
  const { meta, chapters, findings, checklist } = report;
  const rColor = riskAnsi(meta.overallRiskLevel, c);
  const lines: string[] = [];

  lines.push(`${c.cyan}${c.bold}prstoryboard${c.reset} ${c.dim}v${meta.toolVersion} · local static PR storyboard${c.reset}`);
  lines.push(`${c.bold}${meta.title}${c.reset}`);
  lines.push(
    `${c.dim}Source:${c.reset} ${meta.sourceLabel}  ${c.dim}|${c.reset}  ` +
      `${c.dim}Risk:${c.reset} ${rColor}${c.bold}${meta.overallRiskScore}/100 ${meta.overallRiskLevel.toUpperCase()}${c.reset}  ${c.dim}|${c.reset}  ` +
      `${c.dim}Est:${c.reset} ${c.cyan}~${meta.estimatedMinutes}m${c.reset}  ${c.dim}|${c.reset}  ` +
      `${meta.totalFiles} files (${c.emerald}+${meta.totalAdditions}${c.reset}/${c.rose}-${meta.totalDeletions}${c.reset})`,
  );
  lines.push('');

  if (chapters.length === 0) {
    lines.push(`${c.dim}No changes detected in diff.${c.reset}`);
    return lines.join('\n') + '\n';
  }

  // Chapter Timeline
  lines.push(`${c.cyan}${c.bold}CHAPTER TIMELINE (Reading Order)${c.reset}`);
  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    const cc = riskAnsi(ch.riskLevel, c);
    const branch = i === chapters.length - 1 ? '└' : '├';
    const rail = i === chapters.length - 1 ? ' ' : '│';
    lines.push(
      ` ${c.slate}${branch}─${c.reset} ${c.bold}${ch.code} ${ch.title}${c.reset} ${c.dim}(${ch.files.length} file${ch.files.length === 1 ? '' : 's'} · ~${ch.reviewMinutes}m · +${ch.additions}/-${ch.deletions})${c.reset} ${cc}${ch.riskLevel.toUpperCase()}${c.reset}`,
    );
    for (const fa of ch.files) {
      const fc = riskAnsi(fa.riskLevel, c);
      lines.push(
        ` ${c.slate}${rail}${c.reset}  ${c.dim}${String(fa.orderIndex).padStart(2, '0')}.${c.reset} ${fa.file.path} ${c.emerald}+${fa.file.additions}${c.reset}${c.dim}/${c.reset}${c.rose}-${fa.file.deletions}${c.reset} ${fc}[${fa.riskScore}]${c.reset} ${c.dim}${fa.reviewMinutes}m${c.reset}`,
      );
    }
  }
  lines.push('');

  // Risk & Attention Heatmap
  lines.push(`${c.amber}${c.bold}RISK & ATTENTION HEATMAP${c.reset}`);
  const ranked = [...report.files].sort((a, b) => b.riskScore - a.riskScore).slice(0, 6);
  for (const fa of ranked) {
    const fc = riskAnsi(fa.riskLevel, c);
    const p = fa.file.path.length > 42 ? `…${fa.file.path.slice(-41)}` : fa.file.path.padEnd(42, ' ');
    lines.push(
      ` ${fc}${heatBar(fa.riskScore)} ${String(fa.riskScore).padStart(3, ' ')}${c.reset}  ${p}  ${c.dim}${fa.riskLevel.padEnd(8, ' ')}${c.reset}`,
    );
  }
  lines.push('');

  // Top Findings
  if (findings.length > 0) {
    lines.push(`${c.rose}${c.bold}FLAGGED FINDINGS (${findings.length})${c.reset}`);
    for (const f of findings.slice(0, 8)) {
      const fc = riskAnsi(f.severity, c);
      const loc = f.filePath ? `${c.dim}(${f.filePath}${f.line ? `:${f.line}` : ''})${c.reset}` : '';
      lines.push(` ${fc}● ${f.severity.toUpperCase().padEnd(8, ' ')}${c.reset} ${f.title} ${loc}`);
    }
    if (findings.length > 8) {
      lines.push(` ${c.dim}...and ${findings.length - 8} more finding(s)${c.reset}`);
    }
    lines.push('');
  }

  // Checklist preview
  lines.push(`${c.emerald}${c.bold}REVIEWER CHECKLIST (${checklist.length} items)${c.reset}`);
  for (const item of checklist.slice(0, 6)) {
    lines.push(` [ ] ${c.dim}[${item.priority.toUpperCase()}]${c.reset} ${item.text}`);
  }
  if (checklist.length > 6) {
    lines.push(` ${c.dim}...and ${checklist.length - 6} more checklist item(s) in HTML/Markdown export${c.reset}`);
  }
  lines.push('');

  lines.push(
    `${c.dim}Export: --html storyboard.html | --markdown pr.md | --svg card.svg | --badge badge.svg | --json${c.reset}`,
  );
  return lines.join('\n') + '\n';
}
