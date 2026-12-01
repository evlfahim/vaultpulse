import { describe, it, expect, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watchVault } from '../src/core/watch';

const tmpDirs: string[] = [];
afterEach(async () => {
  while (tmpDirs.length) await fs.rm(tmpDirs.pop()!, { recursive: true, force: true });
});

async function makeVault(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vp-watch-'));
  tmpDirs.push(dir);
  await fs.writeFile(path.join(dir, 'a.md'), '# A\n');
  return dir;
}

describe('watchVault', () => {
  it('detects file changes and invokes onChange', async () => {
    const vault = await makeVault();
    const events: string[][] = [];
    const handle = watchVault(vault, {
      debounceMs: 30,
      onChange: r => { events.push([...r.changed, ...r.added, ...r.removed]); },
    });
    await handle.scan(); // prime cache
    await fs.writeFile(path.join(vault, 'b.md'), '# B\n');
    await new Promise(r => setTimeout(r, 500));
    handle.close();
    expect(events.length).toBeGreaterThan(0);
    expect(events.flat()).toContain('b.md');
  });

  it('close() stops further events', async () => {
    const vault = await makeVault();
    let count = 0;
    const handle = watchVault(vault, { debounceMs: 30, onChange: () => { count++; } });
    await handle.scan();
    handle.close();
    await fs.writeFile(path.join(vault, 'c.md'), '# C\n');
    await new Promise(r => setTimeout(r, 300));
    expect(count).toBe(0);
  });
});
