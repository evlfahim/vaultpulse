import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Issue, IssueCategory, Severity, TidyAction, TidyActionKind } from './types';

const CATEGORY_KIND: Record<IssueCategory, TidyActionKind> = {
  'broken-link': 'fix-link',
  'stale': 'review-note',
  'orphan': 'promote',
  'missing-frontmatter': 'add-frontmatter',
  'long-note': 'split-note',
  'dump-page': 'add-summary',
  'unsourced-claim': 'add-source',
};

const KIND_TITLE: Record<TidyActionKind, string> = {
  'fix-link': 'Fix broken link',
  'review-note': 'Review note',
  'promote': 'Promote orphan note',
  'add-summary': 'Add summary',
  'add-frontmatter': 'Add frontmatter',
  'split-note': 'Split long note',
  'add-source': 'Add source',
};

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, error: 1, warning: 2, info: 3 };

function actionId(kind: TidyActionKind, notePath: string): string {
  return `${kind}:${notePath}`;
}

export function buildTidyQueue(issues: Issue[], doneIds: Set<string> = new Set()): TidyAction[] {
  const groups = new Map<string, { kind: TidyActionKind; notePath: string; issues: Issue[] }>();
  for (const issue of issues) {
    const kind = CATEGORY_KIND[issue.category];
    const key = `${kind}:${issue.notePath}`;
    const g = groups.get(key);
    if (g) g.issues.push(issue);
    else groups.set(key, { kind, notePath: issue.notePath, issues: [issue] });
  }

  const actions: TidyAction[] = [];
  for (const g of groups.values()) {
    const top = g.issues.reduce((a, b) => (SEVERITY_RANK[a.severity] <= SEVERITY_RANK[b.severity] ? a : b));
    const id = actionId(g.kind, g.notePath);
    const reasons = g.issues.map(i => i.message);
    actions.push({
      id,
      kind: g.kind,
      priority: SEVERITY_RANK[top.severity],
      notePath: g.notePath,
      title: KIND_TITLE[g.kind],
      reason: reasons.length === 1 ? reasons[0] : `${reasons[0]} (+${reasons.length - 1} more)`,
      done: doneIds.has(id),
      issueIds: g.issues.map(i => i.id),
    });
  }

  actions.sort((a, b) => a.priority - b.priority || a.notePath.localeCompare(b.notePath) || a.kind.localeCompare(b.kind));
  return actions;
}

export function loadDoneState(statePath: string): Set<string> {
  if (!existsSync(statePath)) return new Set();
  try {
    const raw = JSON.parse(readFileSync(statePath, 'utf8'));
    if (Array.isArray(raw)) return new Set(raw.filter(x => typeof x === 'string'));
    if (raw && Array.isArray(raw.done)) return new Set(raw.done.filter((x: unknown) => typeof x === 'string'));
    return new Set();
  } catch {
    return new Set();
  }
}

export function saveDoneState(statePath: string, doneIds: Set<string>): void {
  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(statePath, JSON.stringify({ done: [...doneIds].sort() }, null, 2) + '\n');
}

export function toggleActionDone(statePath: string, actionId: string): Set<string> {
  const done = loadDoneState(statePath);
  if (done.has(actionId)) done.delete(actionId);
  else done.add(actionId);
  saveDoneState(statePath, done);
  return done;
}

export function setActionDone(statePath: string, actionId: string, done: boolean): Set<string> {
  const doneSet = loadDoneState(statePath);
  if (done) doneSet.add(actionId);
  else doneSet.delete(actionId);
  saveDoneState(statePath, doneSet);
  return doneSet;
}
