import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildTidyQueueMarkdown, exportTidyQueue } from '../src/core/export';
import type { VaultReport } from '../src/core/types';

function report(overrides: Partial<VaultReport> = {}): VaultReport {
  return {
    scannedAt: '2026-12-02T00:00:00.000Z',
    vaultPath: '/tmp/x',
    noteCount: 3,
    score: 80,
    severityCounts: { critical: 0, error: 0, warning: 1, info: 0 },
    categoryScores: [],
    issues: [],
    tidyQueue: [
      { id: 'fix-link:a.md', kind: 'fix-link', priority: 1, notePath: 'a.md', title: 'Fix broken link', reason: 'broken link', done: false, issueIds: ['i1'] },
      { id: 'review-note:b.md', kind: 'review-note', priority: 2, notePath: 'b.md', title: 'Review note', reason: 'stale', done: true, issueIds: ['i2'] },
    ],
    ...overrides,
  };
}

describe('export', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), 'vp-export-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('builds markdown with pending and done sections', () => {
    const md = buildTidyQueueMarkdown(report());
    expect(md).toContain('# VaultPulse Tidy Queue');
    expect(md).toContain('## Pending (1)');
    expect(md).toContain('- [ ] **Fix broken link**');
    expect(md).toContain('## Done (1)');
    expect(md).toContain('- [x] **Review note**');
  });

  it('handles empty queue', () => {
    const md = buildTidyQueueMarkdown(report({ tidyQueue: [] }));
    expect(md).toContain('no actions');
  });

  it('writes file to default path', () => {
    const vault = path.join(dir, 'vault');
    const target = exportTidyQueue(report({ vaultPath: vault }));
    expect(target).toBe(path.join(vault, '.vaultpulse', 'tidy-queue.md'));
    expect(existsSync(target)).toBe(true);
    expect(readFileSync(target, 'utf8')).toContain('VaultPulse Tidy Queue');
  });

  it('writes to custom --out path', () => {
    const target = exportTidyQueue(report(), path.join(dir, 'out.md'));
    expect(target).toBe(path.join(dir, 'out.md'));
    expect(existsSync(target)).toBe(true);
  });
});
