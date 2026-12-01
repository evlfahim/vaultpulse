import { describe, it, expect } from 'vitest';
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const vault = join(__dirname, 'fixtures', 'vault');

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

describe('fixture vault', () => {
  it('contains markdown notes with varied states', () => {
    const files = walk(vault).filter(f => f.endsWith('.md'));
    expect(files.length).toBeGreaterThanOrEqual(8);
    const contents = files.map(f => readFileSync(f, 'utf8'));
    expect(contents.some(c => c.includes('[['))).toBe(true);
    expect(contents.some(c => !c.startsWith('---'))).toBe(true); // missing frontmatter
  });

  it('has a stale note (old mtime) and fresh notes', () => {
    const stale = statSync(join(vault, 'notes', 'stale.md')).mtimeMs;
    const fresh = statSync(join(vault, 'notes', 'home.md')).mtimeMs;
    expect(fresh - stale).toBeGreaterThan(30 * 24 * 3600 * 1000);
  });
});
