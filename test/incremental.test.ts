import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { IncrementalScanner } from '../src/core/incremental';

let dir: string;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vp-inc-'));
  await fs.writeFile(path.join(dir, 'a.md'), '# A\nhello [[b]]\n');
  await fs.writeFile(path.join(dir, 'b.md'), '# B\nworld\n');
});
afterEach(async () => { await fs.rm(dir, { recursive: true, force: true }); });

describe('IncrementalScanner', () => {
  it('first scan adds all notes', async () => {
    const r = await new IncrementalScanner(dir).scan();
    expect(r.added.sort()).toEqual(['a.md', 'b.md']);
    expect(r.notes).toHaveLength(2);
  });

  it('second scan reports all unchanged', async () => {
    const s = new IncrementalScanner(dir);
    await s.scan();
    const r = await s.scan();
    expect(r.unchanged.sort()).toEqual(['a.md', 'b.md']);
    expect(r.changed).toHaveLength(0);
  });

  it('re-scans only changed notes', async () => {
    const s = new IncrementalScanner(dir);
    await s.scan();
    await new Promise(r => setTimeout(r, 20));
    await fs.writeFile(path.join(dir, 'a.md'), '# A\nchanged [[b]]\n');
    const r = await s.scan();
    expect(r.changed).toEqual(['a.md']);
    expect(r.unchanged).toEqual(['b.md']);
    expect(r.notes.find(n => n.path === 'a.md')!.content).toContain('changed');
  });

  it('detects added and removed files', async () => {
    const s = new IncrementalScanner(dir);
    await s.scan();
    await fs.writeFile(path.join(dir, 'c.md'), '# C\n');
    await fs.rm(path.join(dir, 'b.md'));
    const r = await s.scan();
    expect(r.added).toEqual(['c.md']);
    expect(r.removed).toEqual(['b.md']);
    expect(r.notes.map(n => n.path).sort()).toEqual(['a.md', 'c.md']);
  });
});
