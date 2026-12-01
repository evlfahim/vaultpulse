// Core types for VaultPulse. Pure TypeScript, no Obsidian imports.

export type Severity = 'info' | 'warning' | 'error' | 'critical';

export type IssueCategory =
  | 'broken-link'
  | 'orphan'
  | 'stale'
  | 'missing-frontmatter'
  | 'long-note'
  | 'dump-page'
  | 'unsourced-claim';

export interface Frontmatter {
  title?: string;
  tags?: string[];
  status?: string;
  reviewed?: string; // ISO date
  source?: string;
  [key: string]: unknown;
}

export interface Link {
  raw: string;          // as written, e.g. "[[Note Title|alias]]"
  target: string;       // resolved note path/title without alias
  alias?: string;
  line: number;         // 1-based line number in the source note
  kind: 'wikilink' | 'markdown';
}

export interface Heading {
  level: number; // 1-6
  text: string;
  line: number;
}

export interface Note {
  path: string;          // vault-relative path, posix separators
  title: string;         // frontmatter title or first H1 or filename
  content: string;       // raw markdown
  frontmatter: Frontmatter | null;
  links: Link[];
  headings: Heading[];
  mtime: number;         // epoch ms
  sizeBytes: number;
  wordCount: number;
}

export interface Issue {
  id: string;            // stable id, e.g. "broken-link:path:line"
  category: IssueCategory;
  severity: Severity;
  notePath: string;      // note the issue is about
  message: string;       // one-line human reason
  detail?: string;
  line?: number;
}

export type TidyActionKind =
  | 'fix-link'
  | 'review-note'
  | 'promote'
  | 'add-summary'
  | 'add-frontmatter'
  | 'split-note'
  | 'add-source';

export interface TidyAction {
  id: string;
  kind: TidyActionKind;
  priority: number;      // lower = do first
  notePath: string;
  title: string;         // short action label
  reason: string;        // one-line reason
  done: boolean;
  issueIds: string[];
}

export interface CategoryScore {
  category: IssueCategory;
  score: number;         // 0-100
  issueCount: number;
}

export interface VaultReport {
  scannedAt: string;     // ISO timestamp
  vaultPath: string;
  noteCount: number;
  score: number;         // 0-100
  severityCounts: Record<Severity, number>;
  categoryScores: CategoryScore[];
  issues: Issue[];
  tidyQueue: TidyAction[];
}

export interface ScanOptions {
  now?: Date;            // injectable clock for tests
  staleDays?: number;    // notes older than this are stale (default 30)
  longNoteWords?: number; // notes longer than this without headings are long (default 400)
  dumpPageWords?: number; // notes shorter than this with no headings are dump pages (default 80)
}
