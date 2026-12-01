import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadTrend, saveTrend, appendTrend, trendSummary } from '../src/core/trend';

let dir: string;
let path: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'vp-trend-')); path = join(dir, 'trend.json'); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('trend store', () => {
  it('loads empty when missing', () => {
    expect(loadTrend(path)).toEqual([]);
  });

  it('appends and persists entries', () => {
    appendTrend(path, { timestamp: '2026-12-02T00:00:00Z', score: 80, noteCount: 9, issueCount: 3 });
    appendTrend(path, { timestamp: '2026-12-02T01:00:00Z', score: 85, noteCount: 9, issueCount: 2 });
    const loaded = loadTrend(path);
    expect(loaded).toHaveLength(2);
    expect(loaded[1].score).toBe(85);
  });

  it('trims to maxEntries', () => {
    for (let i = 0; i < 10; i++) appendTrend(path, { timestamp: `t${i}`, score: i, noteCount: 1, issueCount: 0 }, 5);
    expect(loadTrend(path)).toHaveLength(5);
    expect(loadTrend(path)[0].score).toBe(5);
  });

  it('tolerates corrupt files', () => {
    writeFileSync(path, 'not json');
    expect(loadTrend(path)).toEqual([]);
    writeFileSync(path, JSON.stringify({ entries: [{ timestamp: 'x', score: 50 }, { bad: true }] }));
    expect(loadTrend(path)).toHaveLength(1);
  });

  it('computes summary with delta', () => {
    const entries = [
      { timestamp: 'a', score: 70, noteCount: 1, issueCount: 1 },
      { timestamp: 'b', score: 90, noteCount: 1, issueCount: 0 },
    ];
    const s = trendSummary(entries);
    expect(s.latest).toBe(90);
    expect(s.previous).toBe(70);
    expect(s.delta).toBe(20);
    expect(s.min).toBe(70);
    expect(s.max).toBe(90);
    expect(s.count).toBe(2);
  });

  it('saveTrend writes entries array', () => {
    saveTrend(path, [{ timestamp: 'a', score: 1, noteCount: 1, issueCount: 0 }]);
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    expect(raw.entries).toHaveLength(1);
  });
});
