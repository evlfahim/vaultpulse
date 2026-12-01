#!/usr/bin/env tsx
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReport } from '../cli/main';
import { loadTrend, appendTrend, trendSummary } from '../core/trend';
import { watchVault } from '../core/watch';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

export interface ServeOptions {
  vaultPath: string;
  port?: number;
  statePath?: string;
  trendPath?: string;
}

export function createServer(opts: ServeOptions): http.Server {
  const vaultPath = path.resolve(opts.vaultPath);
  const statePath = opts.statePath ?? path.join(vaultPath, '.vaultpulse', 'done.json');
  const trendPath = opts.trendPath ?? path.join(vaultPath, '.vaultpulse', 'trend.json');

  async function report() {
    const r = await buildReport(vaultPath, statePath);
    return r;
  }

  const clients = new Set<import('node:http').ServerResponse>();
  const watcher = watchVault(vaultPath, {
    onChange: () => {
      for (const c of clients) c.write('data: changed\n\n');
    },
  });

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const p = url.pathname;

      if (p === '/api/events' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write('data: connected\n\n');
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }
      if (p === '/api/report' && req.method === 'GET') {
        const r = await report();
        const trend = loadTrend(trendPath);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ...r, trend: trendSummary(trend), trendEntries: trend }));
        return;
      }
      if (p === '/api/refresh' && req.method === 'POST') {
        const r = await report();
        const trend = appendTrend(trendPath, {
          timestamp: r.scannedAt,
          score: r.score,
          noteCount: r.noteCount,
          issueCount: r.issues.length,
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ...r, trend: trendSummary(trend), trendEntries: trend }));
        return;
      }
      if (p === '/api/toggle' && req.method === 'POST') {
        const body = await readBody(req);
        const { id, done } = JSON.parse(body || '{}');
        if (typeof id !== 'string') { res.writeHead(400); res.end('{"error":"id required"}'); return; }
        if (done !== undefined && typeof done !== 'boolean') { res.writeHead(400); res.end('{"error":"done must be a boolean"}'); return; }
        const { toggleActionDone, setActionDone } = await import('../core/tidy');
        if (typeof done === 'boolean') setActionDone(statePath, id, done);
        else toggleActionDone(statePath, id);
        const r = await report();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(r));
        return;
      }
      if (p === '/' || p === '/index.html') {
        const html = await readFile(path.join(PUBLIC_DIR, 'index.html'));
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      const file = path.join(PUBLIC_DIR, p.replace(/^\/+/, ''));
      if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); res.end(); return; }
      try {
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404); res.end('Not found');
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(err) }));
    }
  });
  server.on('close', () => watcher.close());
  return server;
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', c => (data += c));
    req.on('end', () => resolve(data));
  });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const vault = args.find(a => !a.startsWith('--'));
  if (!vault) { console.error('Usage: vaultpulse serve <vault> [--port N]'); process.exit(2); }
  const portIdx = args.indexOf('--port');
  const port = portIdx >= 0 ? Number(args[portIdx + 1]) : 4173;
  const vaultAbs = path.resolve(vault);
  try {
    const st = await import('node:fs/promises').then(m => m.stat(vaultAbs));
    if (!st.isDirectory()) throw new Error('not a directory');
  } catch {
    console.error(`Error: vault not found: ${vault}`);
    console.error('Provide a path to an existing vault directory, e.g. `npm run serve -- ./my-vault`.');
    process.exit(2);
  }
  const server = createServer({ vaultPath: vault, port });
  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Error: port ${port} is already in use.`);
      console.error(`Pick another port, e.g. \`npm run serve -- ${vault} --port ${port + 1}\`.`);
      process.exit(2);
    }
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
  server.listen(port, () => {
    console.log(`VaultPulse dashboard — ${vaultAbs}`);
    console.log(`Serving on http://localhost:${port}`);
  });
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href;
if (isMain) main().catch(err => { console.error(err); process.exit(1); });
