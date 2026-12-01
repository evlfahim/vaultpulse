import type { Issue, Note, ScanOptions } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

function noteKey(n: Note): string {
  return n.path.replace(/\.md$/i, '').toLowerCase();
}

function titleKey(n: Note): string {
  return n.title.toLowerCase();
}

function resolves(target: string, notes: Note[]): boolean {
  const t = target.replace(/\.md$/i, '').toLowerCase();
  return notes.some(n => {
    const k = noteKey(n);
    const base = k.split('/').pop()!;
    return k === t || base === t || titleKey(n) === t;
  });
}

export function detectIssues(notes: Note[], opts: ScanOptions = {}): Issue[] {
  const now = opts.now ?? new Date();
  const staleDays = opts.staleDays ?? 30;
  const longNoteWords = opts.longNoteWords ?? 400;
  const dumpPageWords = opts.dumpPageWords ?? 80;
  const issues: Issue[] = [];

  const linked = new Set<string>();
  for (const n of notes) {
    for (const l of n.links) {
      const t = l.target.replace(/\.md$/i, '').toLowerCase();
      for (const m of notes) {
        const k = noteKey(m);
        const base = k.split('/').pop()!;
        if (k === t || base === t || titleKey(m) === t) linked.add(m.path);
      }
    }
  }

  for (const n of notes) {
    // broken links
    for (const l of n.links) {
      if (!resolves(l.target, notes)) {
        issues.push({
          id: `broken-link:${n.path}:${l.line}`,
          category: 'broken-link',
          severity: 'error',
          notePath: n.path,
          message: `Broken link to "${l.target}"`,
          line: l.line,
        });
      }
    }
    // orphan
    if (!linked.has(n.path)) {
      issues.push({
        id: `orphan:${n.path}`,
        category: 'orphan',
        severity: 'warning',
        notePath: n.path,
        message: 'Orphan note — nothing links to it',
      });
    }
    // stale
    const ageDays = (now.getTime() - n.mtime) / DAY_MS;
    const reviewed = n.frontmatter?.reviewed;
    const reviewedDate = typeof reviewed === 'string' ? Date.parse(reviewed) : NaN;
    const staleByMtime = ageDays > staleDays;
    const staleByReview = !isNaN(reviewedDate) && (now.getTime() - reviewedDate) / DAY_MS > staleDays;
    if (staleByMtime || staleByReview) {
      issues.push({
        id: `stale:${n.path}`,
        category: 'stale',
        severity: 'warning',
        notePath: n.path,
        message: `Stale — not reviewed in ${Math.floor(ageDays)}d`,
      });
    }
    // missing frontmatter
    if (!n.frontmatter || Object.keys(n.frontmatter).length === 0) {
      issues.push({
        id: `missing-frontmatter:${n.path}`,
        category: 'missing-frontmatter',
        severity: 'info',
        notePath: n.path,
        message: 'Missing frontmatter',
      });
    }
    // long note without headings
    if (n.wordCount > longNoteWords && n.headings.length === 0) {
      issues.push({
        id: `long-note:${n.path}`,
        category: 'long-note',
        severity: 'warning',
        notePath: n.path,
        message: `Long note (${n.wordCount} words) with no headings`,
      });
    }
    // dump page
    if (n.wordCount < dumpPageWords && n.headings.length === 0) {
      issues.push({
        id: `dump-page:${n.path}`,
        category: 'dump-page',
        severity: 'info',
        notePath: n.path,
        message: `Dump page (${n.wordCount} words, no headings)`,
      });
    }
    // unsourced claims: flag individual sentences lacking a source/citation marker
    const fmMatch = n.content.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
    const fmLines = fmMatch ? fmMatch[0].split(/\r?\n/).length - 1 : 0;
    const body = n.content.replace(/^---[\s\S]*?---/, '');
    const bodyLines = body.split(/\r?\n/);
    let inCode = false;
    let flagged = 0;
    for (let li = 0; li < bodyLines.length && flagged < 5; li++) {
      const line = bodyLines[li];
      if (/^\s*```/.test(line)) { inCode = !inCode; continue; }
      if (inCode) continue;
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) continue;
      const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(x => x.trim().length > 10);
      for (const s of sentences) {
        if (flagged >= 5) break;
        const hasSource = /(source:|src:|\[\d+\]|\(https?:\/\/|\[[^\]]+\]\()/i.test(s);
        if (!hasSource && /[.!?]/.test(s)) {
          issues.push({
            id: `unsourced-claim:${n.path}:${li + 1}:${Math.abs(hash(s))}`,
            category: 'unsourced-claim',
            severity: 'info',
            notePath: n.path,
            message: `Unsourced claim: "${s.trim().slice(0, 80)}"`,
            line: li + 1 + fmLines,
          });
          flagged++;
        }
      }
    }
  }

  return issues;
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
