#!/usr/bin/env node
import path from 'node:path';
import { stat } from 'node:fs/promises';
import { scanVault } from '../core/scanner';
import { detectIssues } from '../core/detectors';
import { healthScore, severityCounts, categoryScores } from '../core/score';
import { buildTidyQueue, loadDoneState } from '../core/tidy';
import { exportTidyQueue } from '../core/export';
import { watchVault } from '../core/watch';
import type { VaultReport } from '../core/types';

const SEVERITY_ORDER = ['critical', 'error', 'warning', 'info'] as const;

function usage(exitCode = 2): never {
  const out = exitCode === 0 ? console.log : console.error;
  out('Usage: vaultpulse <command> [args]');
  out('Commands:');
  out('  scan <vault> [--json] [--state <file>]   Scan a vault and print score, issues and tidy queue');
  out('  export <vault> [--out <file>] [--state <file>]   Write tidy queue as markdown checklist into the vault');
  out('  watch <vault>   Re-scan on file change and print a summary');
  out('');
  out('Options:');
  out('  -h, --help   Show this help and exit');
  process.exit(exitCode);
}

export async function buildReport(vaultPath: string, statePath?: string): Promise<VaultReport> {
  const abs = path.resolve(vaultPath);
  const notes = await scanVault(abs);
  const issues = detectIssues(notes);
  const done = loadDoneState(statePath ?? path.join(abs, '.vaultpulse', 'done.json'));
  const tidyQueue = buildTidyQueue(issues, done);
  return {
    scannedAt: new Date().toISOString(),
    vaultPath: abs,
    noteCount: notes.length,
    score: healthScore(issues),
    severityCounts: severityCounts(issues),
    categoryScores: categoryScores(issues),
    issues,
    tidyQueue,
  };
}

function printReport(report: VaultReport): void {
  console.log(`VaultPulse — ${report.vaultPath}`);
  console.log(`Scanned ${report.noteCount} notes at ${report.scannedAt}`);
  console.log('');
  console.log(`Health score: ${report.score}/100`);
  const sc = report.severityCounts;
  console.log(`  critical:${sc.critical} error:${sc.error} warning:${sc.warning} info:${sc.info}`);
  console.log('');
  console.log('Category scores:');
  for (const c of report.categoryScores) {
    console.log(`  ${c.category.padEnd(20)} ${String(c.score).padStart(3)}/100  (${c.issueCount} issues)`);
  }
  console.log('');
  console.log(`Issues (${report.issues.length}):`);
  for (const sev of SEVERITY_ORDER) {
    for (const i of report.issues.filter(i => i.severity === sev)) {
      console.log(`  [${sev.toUpperCase().padEnd(8)}] ${i.notePath}${i.line ? `:${i.line}` : ''} — ${i.message}`);
    }
  }
  console.log('');
  console.log(`Tidy queue (${report.tidyQueue.length}):`);
  if (report.tidyQueue.length === 0) console.log('  (empty — vault is tidy)');
  for (const a of report.tidyQueue) {
    console.log(`  [${a.done ? 'x' : ' '}] ${a.title} — ${a.notePath}`);
    console.log(`      ${a.reason}`);
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (cmd === '--help' || cmd === '-h') usage(0);
  if (!cmd) usage();
  if (cmd !== 'scan' && cmd !== 'export' && cmd !== 'watch') usage();
  const rest = args.slice(1);
  const vault = rest.find(a => !a.startsWith('--'));
  if (!vault) usage();
  const vaultAbs = path.resolve(vault);
  try {
    const st = await stat(vaultAbs);
    if (!st.isDirectory()) throw new Error('not a directory');
  } catch {
    console.error(`Error: vault not found: ${vault}`);
    console.error('Provide a path to an existing vault directory, e.g. `vaultpulse scan ./my-vault`.');
    process.exit(2);
  }
  const json = rest.includes('--json');
  const stateIdx = rest.indexOf('--state');
  const statePath = stateIdx >= 0 ? rest[stateIdx + 1] : undefined;
  if (cmd === 'watch') {
    console.log(`Watching ${path.resolve(vault)} for changes... (Ctrl+C to stop)`);
    const handle = watchVault(vault, {
      onChange: async (r) => {
        const report = await buildReport(vault, statePath);
        console.log(`\n[${new Date().toLocaleTimeString()}] changed: ${[...r.changed, ...r.added].join(', ') || '(none)'}${r.removed.length ? ' removed: ' + r.removed.join(', ') : ''}`);
        console.log(`  score ${report.score}/100 — ${report.issues.length} issues, ${report.tidyQueue.length} tidy actions`);
      },
    });
    await handle.scan();
    process.on('SIGINT', () => { handle.close(); process.exit(0); });
    return;
  }
  const report = await buildReport(vault, statePath);
  if (cmd === 'export') {
    const outIdx = rest.indexOf('--out');
    const outPath = outIdx >= 0 ? rest[outIdx + 1] : undefined;
    const target = exportTidyQueue(report, outPath);
    console.log(`Wrote tidy queue to ${target}`);
    return;
  }
  if (json) console.log(JSON.stringify(report, null, 2));
  else printReport(report);
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href;
if (isMain) main().catch(err => {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
