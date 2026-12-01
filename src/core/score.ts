import type { CategoryScore, Issue, IssueCategory, Severity } from './types';

export const SEVERITY_WEIGHT: Record<Severity, number> = {
  info: 2,
  warning: 5,
  error: 10,
  critical: 20,
};

const CATEGORIES: IssueCategory[] = [
  'broken-link',
  'orphan',
  'stale',
  'missing-frontmatter',
  'long-note',
  'dump-page',
  'unsourced-claim',
];

export function severityCounts(issues: Issue[]): Record<Severity, number> {
  const counts: Record<Severity, number> = { info: 0, warning: 0, error: 0, critical: 0 };
  for (const i of issues) counts[i.severity]++;
  return counts;
}

export function healthScore(issues: Issue[]): number {
  const penalty = issues.reduce((sum, i) => sum + SEVERITY_WEIGHT[i.severity], 0);
  return Math.max(0, Math.min(100, 100 - penalty));
}

export function categoryScores(issues: Issue[]): CategoryScore[] {
  return CATEGORIES.map(category => {
    const inCat = issues.filter(i => i.category === category);
    const penalty = inCat.reduce((s, i) => s + SEVERITY_WEIGHT[i.severity], 0);
    return {
      category,
      score: Math.max(0, Math.min(100, 100 - penalty * 2)),
      issueCount: inCat.length,
    };
  });
}
