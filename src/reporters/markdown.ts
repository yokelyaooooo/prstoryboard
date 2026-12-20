import type { RiskLevel, StoryboardReport } from '../types.js';

function riskEmoji(level: RiskLevel): string {
  switch (level) {
    case 'critical':
      return '[CRITICAL]';
    case 'high':
      return '[HIGH]';
    case 'medium':
      return '[MEDIUM]';
    default:
      return '[LOW]';
  }
}

export function renderMarkdownReport(report: StoryboardReport): string {
  const { meta, chapters, findings, checklist } = report;
  const lines: string[] = [];

  lines.push(`## PR Storyboard — ${meta.title}`);
  lines.push('');
  lines.push(
    `**Risk:** \`${meta.overallRiskScore}/100 (${meta.overallRiskLevel.toUpperCase()})\` · **Est. Review Time:** \`~${meta.estimatedMinutes} min\` · **Files:** \`${meta.totalFiles}\` · **Churn:** \`+${meta.totalAdditions} / -${meta.totalDeletions}\` · **Size:** \`${meta.prSizeLabel}\``,
  );
  lines.push('');
  lines.push(`> ${report.summary}`);
  lines.push('');

  if (report.highlights.length > 0) {
    lines.push('**Key Highlights:** ' + report.highlights.map((h) => `\`${h}\``).join(' · '));
    lines.push('');
  }

  lines.push('### Recommended Reading Order');
  lines.push('');
  lines.push('| # | Chapter | File | Churn | Risk | Est. | Notes |');
  lines.push('|---:|---|---|---|---:|---:|---|');

  for (const ch of chapters) {
    for (const fa of ch.files) {
      const churn = `\`+${fa.file.additions}/-${fa.file.deletions}\``;
      const risk = `\`${fa.riskScore} ${fa.riskLevel.toUpperCase()}\``;
      const note = fa.narrativeNote.replace(/\|/g, '\\|');
      lines.push(
        `| ${fa.orderIndex} | ${ch.code} ${ch.title} | \`${fa.file.path}\` | ${churn} | ${risk} | ${fa.reviewMinutes}m | ${note} |`,
      );
    }
  }
  lines.push('');

  if (findings.length > 0) {
    lines.push('### Risk & Attention Findings');
    lines.push('');
    for (const f of findings) {
      const loc = f.filePath ? ` — \`${f.filePath}${f.line ? `:${f.line}` : ''}\`` : '';
      lines.push(`- **${riskEmoji(f.severity)} ${f.title}**${loc}`);
      lines.push(`  - ${f.detail}`);
      lines.push(`  - *Action:* ${f.suggestion}`);
    }
    lines.push('');
  }

  lines.push('### Reviewer Checklist');
  lines.push('');
  for (const item of checklist) {
    const tag = item.priority.toUpperCase();
    lines.push(`- [ ] **[${tag}]** ${item.text}`);
  }
  lines.push('');

  lines.push('---');
  lines.push(
    `*Generated locally by \`prstoryboard\` v${meta.toolVersion} from \`${meta.sourceLabel}\` (zero API keys, zero cloud).*`,
  );
  lines.push('');

  return lines.join('\n');
}
