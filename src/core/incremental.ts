import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Note, ScanOptions } from './types';
import { parseNote } from './scanner';

async function listMarkdown(dir: string, base: string, out: string[]): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '.git' || e.name === 'node_modules') continue;
      await listMarkdown(full, base, out);
    } else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
}

export interface IncrementalScanResult {
  notes: Note[];
  changed: string[];   // paths re-parsed this scan
  added: string[];
  removed: string[];
  unchanged: string[];
}

export class IncrementalScanner {
  private cache = new Map<string, { mtime: number; note: Note }>();
  private vaultPath: string;

  constructor(vaultPath: string) {
    this.vaultPath = path.resolve(vaultPath);
  }

  async scan(_opts: ScanOptions = {}): Promise<IncrementalScanResult> {
    const relPaths: string[] = [];
    await listMarkdown(this.vaultPath, this.vaultPath, relPaths);
    relPaths.sort();

    const seen = new Set<string>();
    const changed: string[] = [];
    const added: string[] = [];
    const unchanged: string[] = [];

    for (const rel of relPaths) {
      seen.add(rel);
      const full = path.join(this.vaultPath, rel);
      const stat = await fs.stat(full);
      const cached = this.cache.get(rel);
      if (cached && cached.mtime === stat.mtimeMs) {
        unchanged.push(rel);
        continue;
      }
      const content = await fs.readFile(full, 'utf8');
      const note = parseNote(rel, content, stat.mtimeMs);
      this.cache.set(rel, { mtime: stat.mtimeMs, note });
      if (cached) changed.push(rel);
      else added.push(rel);
    }

    const removed: string[] = [];
    for (const rel of [...this.cache.keys()]) {
      if (!seen.has(rel)) {
        this.cache.delete(rel);
        removed.push(rel);
      }
    }

    const notes = relPaths.map(rel => this.cache.get(rel)!.note);
    return { notes, changed, added, removed, unchanged };
  }

  reset(): void {
    this.cache.clear();
  }
}
