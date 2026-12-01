import { describe, it, expect } from 'vitest';
import { healthScore, severityCounts, categoryScores, SEVERITY_WEIGHT } from '../src/core/score';
import type { Issue } from '../src/core/types';

function issue(severity: Issue['severity'], category: Issue['category'] = 'broken-link'): Issue {
  return { id: `${category}:x`, category, severity, notePath: 'x.md', message: 'm' };
}

describe('healthScore', () => {
  it('returns 100 for no issues', () => {
    expect(healthScore([])).toBe(100);
  });
  it('subtracts severity weights', () => {
    const issues = [issue('info'), issue('warning'), issue('error'), issue('critical')];
    expect(healthScore(issues)).toBe(100 - (2 + 5 + 10 + 20));
  });
  it('clamps at 0', () => {
    const issues = Array.from({ length: 20 }, () => issue('critical'));
    expect(healthScore(issues)).toBe(0);
  });
});

describe('severityCounts', () => {
  it('counts each severity', () => {
    const issues = [issue('info'), issue('info'), issue('error')];
    expect(severityCounts(issues)).toEqual({ info: 2, warning: 0, error: 1, critical: 0 });
  });
});

describe('categoryScores', () => {
  it('returns all categories with counts', () => {
    const scores = categoryScores([issue('error', 'broken-link')]);
    expect(scores).toHaveLength(7);
    const bl = scores.find(s => s.category === 'broken-link')!;
    expect(bl.issueCount).toBe(1);
    expect(bl.score).toBe(100 - SEVERITY_WEIGHT.error * 2);
    const orphan = scores.find(s => s.category === 'orphan')!;
    expect(orphan.issueCount).toBe(0);
    expect(orphan.score).toBe(100);
  });
  it('clamps at 0', () => {
    const issues = Array.from({ length: 10 }, () => issue('critical', 'stale'));
    const stale = categoryScores(issues).find(s => s.category === 'stale')!;
    expect(stale.score).toBe(0);
  });
});
