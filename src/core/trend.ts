import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

export interface TrendEntry {
  timestamp: string; // ISO
  score: number;     // 0-100
  noteCount: number;
  issueCount: number;
}

export interface TrendStore {
  path: string;
}

export function loadTrend(path: string): TrendEntry[] {
  if (!existsSync(path)) return [];
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    const arr: unknown[] = Array.isArray(raw) ? raw : Array.isArray(raw?.entries) ? raw.entries : [];
    return arr.filter(
      (e): e is TrendEntry =>
        !!e && typeof e === 'object' && typeof (e as Record<string, unknown>).timestamp === 'string' && typeof (e as Record<string, unknown>).score === 'number'
    ) as TrendEntry[];
  } catch {
    return [];
  }
}

export function saveTrend(path: string, entries: TrendEntry[]): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ entries }, null, 2) + '\n');
}

export function appendTrend(path: string, entry: TrendEntry, maxEntries = 500): TrendEntry[] {
  const entries = loadTrend(path);
  entries.push(entry);
  const trimmed = entries.slice(-maxEntries);
  saveTrend(path, trimmed);
  return trimmed;
}

export function trendSummary(entries: TrendEntry[]): {
  latest: number | null;
  previous: number | null;
  delta: number | null;
  min: number | null;
  max: number | null;
  count: number;
} {
  if (entries.length === 0) return { latest: null, previous: null, delta: null, min: null, max: null, count: 0 };
  const scores = entries.map(e => e.score);
  const latest = scores[scores.length - 1];
  const previous = scores.length > 1 ? scores[scores.length - 2] : null;
  return {
    latest,
    previous,
    delta: previous === null ? null : latest - previous,
    min: Math.min(...scores),
    max: Math.max(...scores),
    count: entries.length,
  };
}
