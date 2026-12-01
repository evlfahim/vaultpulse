import { describe, it, expect } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const exec = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'test', 'fixtures', 'vault');

describe('CLI', () => {
  it('scan prints score, issues and tidy queue', async () => {
    const { stdout } = await exec('npx', ['tsx', 'src/cli/main.ts', 'scan', fixture], { cwd: root });
    expect(stdout).toContain('Health score:');
    expect(stdout).toContain('Issues (');
    expect(stdout).toContain('Tidy queue (');
  }, 30000);

  it('scan --json emits valid VaultReport JSON', async () => {
    const { stdout } = await exec('npx', ['tsx', 'src/cli/main.ts', 'scan', fixture, '--json'], { cwd: root });
    const report = JSON.parse(stdout);
    expect(report.noteCount).toBeGreaterThan(0);
    expect(report.score).toBeGreaterThanOrEqual(0);
    expect(report.score).toBeLessThanOrEqual(100);
    expect(Array.isArray(report.issues)).toBe(true);
    expect(Array.isArray(report.tidyQueue)).toBe(true);
  }, 30000);
});

describe('CLI export', () => {
  it('export writes tidy queue markdown into vault', async () => {
    const { mkdtempSync, rmSync, existsSync, readFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const dir = mkdtempSync(path.join(tmpdir(), 'vp-cli-export-'));
    try {
      const { stdout } = await exec('npx', ['tsx', 'src/cli/main.ts', 'export', fixture, '--out', path.join(dir, 'q.md')], { cwd: root });
      expect(stdout).toContain('Wrote tidy queue');
      const md = readFileSync(path.join(dir, 'q.md'), 'utf8');
      expect(md).toContain('VaultPulse Tidy Queue');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30000);
});
