import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildTidyQueue, loadDoneState, saveDoneState, toggleActionDone } from '../src/core/tidy';
import type { Issue } from '../src/core/types';

function issue(partial: Partial<Issue> & { category: Issue['category']; notePath: string }): Issue {
  return {
    id: `${partial.category}:${partial.notePath}`,
    severity: 'warning',
    message: 'msg',
    ...partial,
  } as Issue;
}

describe('buildTidyQueue', () => {
  it('groups issues by kind+note and ranks by severity', () => {
    const issues: Issue[] = [
      issue({ category: 'broken-link', notePath: 'a.md', severity: 'error', message: 'bad link' }),
      issue({ category: 'stale', notePath: 'b.md', severity: 'warning', message: 'stale' }),
      issue({ category: 'orphan', notePath: 'c.md', severity: 'warning', message: 'orphan' }),
      issue({ category: 'broken-link', notePath: 'a.md', severity: 'error', message: 'bad link 2', id: 'broken-link:a.md:2' }),
    ];
    const q = buildTidyQueue(issues);
    expect(q).toHaveLength(3);
    expect(q[0].kind).toBe('fix-link');
    expect(q[0].priority).toBe(1);
    expect(q[0].issueIds).toHaveLength(2);
    expect(q[0].reason).toContain('+1 more');
    expect(q.find(a => a.notePath === 'b.md')!.kind).toBe('review-note');
    expect(q.find(a => a.notePath === 'c.md')!.kind).toBe('promote');
  });

  it('marks done actions from doneIds', () => {
    const issues = [issue({ category: 'stale', notePath: 'x.md' })];
    const q = buildTidyQueue(issues, new Set(['review-note:x.md']));
    expect(q[0].done).toBe(true);
  });

  it('sorts by priority then path', () => {
    const issues: Issue[] = [
      issue({ category: 'stale', notePath: 'b.md', severity: 'warning' }),
      issue({ category: 'stale', notePath: 'a.md', severity: 'warning' }),
      issue({ category: 'broken-link', notePath: 'z.md', severity: 'error' }),
    ];
    const q = buildTidyQueue(issues);
    expect(q.map(a => a.notePath)).toEqual(['z.md', 'a.md', 'b.md']);
  });
});

describe('done-state persistence', () => {
  let dir: string;
  let statePath: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'vaultpulse-tidy-'));
    statePath = join(dir, 'state.json');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('round-trips done state', () => {
    expect(loadDoneState(statePath).size).toBe(0);
    saveDoneState(statePath, new Set(['b', 'a']));
    expect([...loadDoneState(statePath)].sort()).toEqual(['a', 'b']);
    const raw = JSON.parse(readFileSync(statePath, 'utf8'));
    expect(raw.done).toEqual(['a', 'b']);
  });

  it('toggles action done state', () => {
    toggleActionDone(statePath, 'fix-link:a.md');
    expect(loadDoneState(statePath).has('fix-link:a.md')).toBe(true);
    toggleActionDone(statePath, 'fix-link:a.md');
    expect(loadDoneState(statePath).has('fix-link:a.md')).toBe(false);
  });

  it('tolerates corrupt state file', () => {
    const { writeFileSync } = require('node:fs');
    writeFileSync(statePath, 'not json');
    expect(loadDoneState(statePath).size).toBe(0);
  });
});
