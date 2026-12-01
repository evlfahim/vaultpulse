import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer } from '../src/web/server';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

const vault = path.resolve('test/fixtures/vault');
let server: ReturnType<typeof createServer>;
let base: string;

beforeAll(async () => {
  server = createServer({ vaultPath: vault, statePath: '/tmp/vaultpulse-test-done.json', trendPath: '/tmp/vaultpulse-test-trend.json' });
  await new Promise<void>(r => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => { await new Promise(r => server.close(r)); });

describe('web dashboard server', () => {
  it('serves index.html', async () => {
    const res = await fetch(base + '/');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('VaultPulse');
  });
  it('serves report JSON', async () => {
    const res = await fetch(base + '/api/report');
    const r = await res.json() as any;
    expect(r.noteCount).toBeGreaterThan(0);
    expect(typeof r.score).toBe('number');
    expect(Array.isArray(r.tidyQueue)).toBe(true);
  });
  it('toggles an action', async () => {
    const r = await (await fetch(base + '/api/report')).json() as any;
    const id = r.tidyQueue[0]?.id;
    if (!id) return;
    const res = await fetch(base + '/api/toggle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    expect(res.status).toBe(200);
    const after = await res.json() as any;
    expect(after.tidyQueue.find((a: any) => a.id === id).done).toBe(true);
    await fetch(base + '/api/toggle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
  });
  it('records trend on refresh', async () => {
    const res = await fetch(base + '/api/refresh', { method: 'POST' });
    const r = await res.json() as any;
    expect(r.trend.count).toBeGreaterThan(0);
  });
});

describe('explicit done field', () => {
  it('sets done=true and done=false explicitly', async () => {
    const r = await (await fetch(base + '/api/report')).json() as any;
    const id = r.tidyQueue[0]?.id;
    if (!id) return;
    await fetch(base + '/api/toggle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, done: false }) });
    let after = await (await fetch(base + '/api/toggle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, done: true }) })).json() as any;
    expect(after.tidyQueue.find((a: any) => a.id === id).done).toBe(true);
    after = await (await fetch(base + '/api/toggle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, done: false }) })).json() as any;
    expect(after.tidyQueue.find((a: any) => a.id === id).done).toBe(false);
  });
  it('rejects non-boolean done', async () => {
    const res = await fetch(base + '/api/toggle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'x', done: 'yes' }) });
    expect(res.status).toBe(400);
  });
});
