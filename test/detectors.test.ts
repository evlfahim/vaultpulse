import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { scanVault } from '../src/core/scanner';
import { detectIssues } from '../src/core/detectors';

const FIXTURE = path.resolve(__dirname, 'fixtures/vault');

describe('detectIssues', () => {
  it('detects broken links, orphans, stale, missing frontmatter, long notes, dump pages, unsourced claims', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    const cats = new Set(issues.map(i => i.category));
    expect(cats.has('broken-link')).toBe(true);
    expect(cats.has('orphan')).toBe(true);
    expect(cats.has('stale')).toBe(true);
    expect(cats.has('missing-frontmatter')).toBe(true);
    expect(cats.has('long-note')).toBe(true);
    expect(cats.has('dump-page')).toBe(true);
    expect(cats.has('unsourced-claim')).toBe(true);
  });

  it('flags the known broken link in welcome.md', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    const broken = issues.filter(i => i.category === 'broken-link');
    expect(broken.some(i => i.notePath.endsWith('welcome.md') && i.message.includes('Missing Note'))).toBe(true);
  });

  it('flags orphan.md as orphan', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    expect(issues.some(i => i.category === 'orphan' && i.notePath.endsWith('orphan.md'))).toBe(true);
  });

  it('flags stale.md as stale', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    expect(issues.some(i => i.category === 'stale' && i.notePath.endsWith('stale.md'))).toBe(true);
  });

  it('flags no-frontmatter.md as missing frontmatter', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    expect(issues.some(i => i.category === 'missing-frontmatter' && i.notePath.endsWith('no-frontmatter.md'))).toBe(true);
  });

  it('flags long-note.md as long note without headings', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    expect(issues.some(i => i.category === 'long-note' && i.notePath.endsWith('long-note.md'))).toBe(true);
  });

  it('flags dump.md as dump page', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    expect(issues.some(i => i.category === 'dump-page' && i.notePath.endsWith('dump.md'))).toBe(true);
  });

  it('flags unsourced.md as unsourced claim', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') });
    expect(issues.some(i => i.category === 'unsourced-claim' && i.notePath.endsWith('unsourced.md'))).toBe(true);
  });

  it('produces stable ids', async () => {
    const notes = await scanVault(FIXTURE);
    const a = detectIssues(notes, { now: new Date('2026-12-02') }).map(i => i.id).sort();
    const b = detectIssues(notes, { now: new Date('2026-12-02') }).map(i => i.id).sort();
    expect(a).toEqual(b);
  });
});

describe('unsourced-claim sentence granularity', () => {
  it('flags individual sentences, not whole note bodies', async () => {
    const notes = await scanVault(FIXTURE);
    const issues = detectIssues(notes, { now: new Date('2026-12-02') })
      .filter(i => i.category === 'unsourced-claim' && i.notePath.endsWith('unsourced.md'));
    expect(issues.length).toBeGreaterThanOrEqual(2);
    expect(issues.every(i => i.line !== undefined)).toBe(true);
    expect(issues.some(i => i.message.includes('sky is blue'))).toBe(true);
    expect(issues.some(i => i.message.includes('boils at 100C'))).toBe(true);
    expect(issues.some(i => i.message.includes('moon is made'))).toBe(false);
  });
});
