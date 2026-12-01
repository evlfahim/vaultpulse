import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Heading, Link, Note, ScanOptions } from './types';
import { parseFrontmatter } from './frontmatter';

const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g;
const MD_LINK_RE = /(?<!!)\[([^\]]+)\]\(([^)]+)\)/g;

export function extractLinks(body: string, lineOffset = 0): Link[] {
  const links: Link[] = [];
  const lines = body.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lineNo = idx + 1 + lineOffset;
    let m: RegExpExecArray | null;
    WIKILINK_RE.lastIndex = 0;
    while ((m = WIKILINK_RE.exec(line)) !== null) {
      const target = m[1].trim();
      if (!target) continue;
      links.push({ raw: m[0], target, alias: m[2]?.trim(), line: lineNo, kind: 'wikilink' });
    }
    MD_LINK_RE.lastIndex = 0;
    while ((m = MD_LINK_RE.exec(line)) !== null) {
      const target = m[2].trim();
      if (!target || /^(https?:|mailto:|#)/.test(target)) continue;
      links.push({ raw: m[0], target, alias: m[1].trim(), line: lineNo, kind: 'markdown' });
    }
  });
  return links;
}

export function extractHeadings(body: string, lineOffset = 0): Heading[] {
  const headings: Heading[] = [];
  const lines = body.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (m) headings.push({ level: m[1].length, text: m[2].trim(), line: idx + 1 + lineOffset });
  });
  return headings;
}

export function countWords(text: string): number {
  const stripped = text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ');
  const m = stripped.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return m ? m.length : 0;
}

export function parseNote(pathRel: string, content: string, mtime: number): Note {
  const { frontmatter, body, lineOffset } = parseFrontmatter(content);
  const headings = extractHeadings(body, lineOffset);
  const links = extractLinks(body, lineOffset);
  const title =
    (frontmatter?.title as string | undefined) ||
    headings.find(h => h.level === 1)?.text ||
    path.basename(pathRel, path.extname(pathRel));
  return {
    path: pathRel,
    title,
    content,
    frontmatter,
    links,
    headings,
    mtime,
    sizeBytes: Buffer.byteLength(content, 'utf8'),
    wordCount: countWords(body),
  };
}

async function walk(dir: string, base: string, out: string[]): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '.git' || e.name === 'node_modules') continue;
      await walk(full, base, out);
    } else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
}

export async function scanVault(vaultPath: string, _opts: ScanOptions = {}): Promise<Note[]> {
  const abs = path.resolve(vaultPath);
  const relPaths: string[] = [];
  await walk(abs, abs, relPaths);
  relPaths.sort();
  const notes: Note[] = [];
  for (const rel of relPaths) {
    const full = path.join(abs, rel);
    const [content, stat] = await Promise.all([fs.readFile(full, 'utf8'), fs.stat(full)]);
    notes.push(parseNote(rel, content, stat.mtimeMs));
  }
  return notes;
}
