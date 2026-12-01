import type { Frontmatter } from './types';

// Minimal frontmatter parser: supports `key: value`, inline `[a, b]` lists,
// and simple block lists. No external deps.
export function parseFrontmatter(content: string): { frontmatter: Frontmatter | null; body: string; lineOffset: number } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { frontmatter: null, body: content, lineOffset: 0 };
  const raw = match[1];
  const body = content.slice(match[0].length);
  const lineOffset = match[0].split(/\r?\n/).length - 1;
  const fm: Frontmatter = {};
  const lines = raw.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) { i++; continue; }
    const m = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!m) { i++; continue; }
    const key = m[1];
    let value = m[2].trim();
    if (value === '') {
      // possible block list
      const items: string[] = [];
      let j = i + 1;
      while (j < lines.length && /^\s*-\s+/.test(lines[j])) {
        items.push(lines[j].replace(/^\s*-\s+/, '').trim().replace(/^["']|["']$/g, ''));
        j++;
      }
      if (items.length) { fm[key] = items; i = j; continue; }
      fm[key] = ''; i++; continue;
    }
    if (value.startsWith('[') && value.endsWith(']')) {
      fm[key] = value.slice(1, -1).split(',').map(s => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    } else {
      fm[key] = value.replace(/^["']|["']$/g, '');
    }
    i++;
  }
  if (Array.isArray(fm.tags)) fm.tags = fm.tags as string[];
  return { frontmatter: fm, body, lineOffset };
}
