import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { VaultReport } from './types';

export function buildTidyQueueMarkdown(report: VaultReport): string {
  const lines: string[] = [];
  lines.push('# VaultPulse Tidy Queue');
  lines.push('');
  lines.push(`> Generated ${report.scannedAt} — health score ${report.score}/100 (${report.noteCount} notes, ${report.issues.length} issues)`);
  lines.push('');
  if (report.tidyQueue.length === 0) {
    lines.push('_Vault is tidy — no actions._');
    lines.push('');
    return lines.join('\n');
  }
  const pending = report.tidyQueue.filter(a => !a.done);
  const done = report.tidyQueue.filter(a => a.done);
  lines.push(`## Pending (${pending.length})`);
  lines.push('');
  for (const a of pending) {
    lines.push(`- [ ] **${a.title}** — \`${a.notePath}\` — ${a.reason}`);
  }
  lines.push('');
  if (done.length > 0) {
    lines.push(`## Done (${done.length})`);
    lines.push('');
    for (const a of done) {
      lines.push(`- [x] **${a.title}** — \`${a.notePath}\` — ${a.reason}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function exportTidyQueue(report: VaultReport, outPath?: string): string {
  const target = outPath ?? join(report.vaultPath, '.vaultpulse', 'tidy-queue.md');
  mkdirSync(dirname(target), { recursive: true });
  const md = buildTidyQueueMarkdown(report);
  writeFileSync(target, md);
  return target;
}
