import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanVault, parseNote, extractLinks, extractHeadings, countWords } from '../src/core/scanner';
import { parseFrontmatter } from '../src/core/frontmatter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const vault = path.join(__dirname, 'fixtures', 'vault');

describe('frontmatter parser', () => {
  it('parses title, tags list, status, reviewed', () => {
    const { frontmatter, body, lineOffset } = parseFrontmatter('---\ntitle: Welcome\ntags: [meta]\nstatus: reviewed\nreviewed: 2026-11-20\n---\n# Body\n');
    expect(frontmatter?.title).toBe('Welcome');
    expect(frontmatter?.tags).toEqual(['meta']);
    expect(frontmatter?.status).toBe('reviewed');
    expect(frontmatter?.reviewed).toBe('2026-11-20');
    expect(body).toBe('# Body\n');
    expect(lineOffset).toBe(6);
  });
  it('returns null frontmatter when absent', () => {
    const { frontmatter, body } = parseFrontmatter('# No fm\n');
    expect(frontmatter).toBeNull();
    expect(body).toBe('# No fm\n');
  });
});

describe('link extraction', () => {
  it('extracts wikilinks with alias and line numbers', () => {
    const links = extractLinks('# T\nSee [[Home|the home]] and [[Missing Note]].\n');
    expect(links).toHaveLength(2);
    expect(links[0]).toMatchObject({ target: 'Home', alias: 'the home', line: 2, kind: 'wikilink' });
    expect(links[1]).toMatchObject({ target: 'Missing Note', line: 2 });
  });
  it('extracts markdown links, skipping external', () => {
    const links = extractLinks('See [docs](./docs.md) and [site](https://x.com).\n');
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ target: './docs.md', kind: 'markdown' });
  });
});

describe('heading extraction', () => {
  it('extracts headings with levels and lines', () => {
    const hs = extractHeadings('# A\ntext\n## B\n');
    expect(hs).toEqual([{ level: 1, text: 'A', line: 1 }, { level: 2, text: 'B', line: 3 }]);
  });
});

describe('word count', () => {
  it('counts words and ignores code fences', () => {
    expect(countWords('one two three')).toBe(3);
    expect(countWords("```\nmany many many\n```\ntwo")).toBe(1);
  });
});

describe('scanVault', () => {
  it('scans the fixture vault', async () => {
    const notes = await scanVault(vault);
    expect(notes.length).toBe(9);
    const welcome = notes.find(n => n.path === 'notes/welcome.md')!;
    expect(welcome.title).toBe('Welcome');
    expect(welcome.frontmatter?.status).toBe('reviewed');
    expect(welcome.headings[0]).toMatchObject({ level: 1, text: 'Welcome' });
    expect(welcome.links.map(l => l.target)).toContain('Home');
    expect(welcome.links.map(l => l.target)).toContain('Missing Note');
    expect(welcome.links.map(l => l.target)).toContain('projects/roadmap');
    expect(welcome.mtime).toBeGreaterThan(0);
    expect(welcome.wordCount).toBeGreaterThan(0);

    const noFm = notes.find(n => n.path === 'notes/no-frontmatter.md')!;
    expect(noFm.frontmatter).toBeNull();
    expect(noFm.title).toBe('No Frontmatter');

    const long = notes.find(n => n.path === 'notes/long-note.md')!;
    expect(long.wordCount).toBeGreaterThan(1000);
    expect(long.headings).toHaveLength(0);

    const stale = notes.find(n => n.path === 'notes/stale.md')!;
    expect(stale.frontmatter?.status).toBe('draft');
  });

  it('parseNote falls back to filename for title', () => {
    const n = parseNote('a/b/my-note.md', 'no frontmatter\n', 0);
    expect(n.title).toBe('my-note');
  });
});
