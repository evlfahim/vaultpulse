const $ = id => document.getElementById(id);

async function load() {
  const r = await fetch('/api/report').then(x => x.json());
  render(r);
}

function render(r) {
  $('vault-path').textContent = r.vaultPath;
  $('scanned-at').textContent = 'scanned ' + new Date(r.scannedAt).toLocaleString();
  $('score').textContent = r.score;
  $('score').style.color = r.score >= 80 ? '#5eead4' : r.score >= 50 ? '#ffe066' : '#ff8a8a';
  $('severity-row').innerHTML = Object.entries(r.severityCounts).map(([s, n]) =>
    `<span class="sev-pill sev-${s}">${s}: ${n}</span>`).join('');
  $('categories').innerHTML = r.categoryScores.map(c => `
    <div class="cat-row"><span>${c.category}</span>
      <div class="bar"><div style="width:${c.score}%"></div></div>
      <span>${c.score}</span></div>`).join('');
  $('queue-count').textContent = `(${r.tidyQueue.length})`;
  $('queue').innerHTML = r.tidyQueue.map(a => `
    <li class="${a.done ? 'done' : ''}">
      <input type="checkbox" data-id="${a.id}" ${a.done ? 'checked' : ''}>
      <div><div class="title">${a.title} — ${a.notePath}</div><div class="reason">${a.reason}</div></div>
    </li>`).join('') || '<li class="muted">Vault is tidy.</li>';
  $('issue-count').textContent = `(${r.issues.length})`;
  $('issues').innerHTML = r.issues.map(i => `
    <li><span class="sev-tag sev-${i.severity}">${i.severity}</span><strong>${i.notePath}</strong>${i.line ? ':' + i.line : ''} — ${i.message}</li>`).join('');
  renderTrend(r.trend, r.trendEntries || []);
  document.querySelectorAll('#queue input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', async () => {
      await fetch('/api/toggle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: cb.dataset.id, done: cb.checked }) });
      load();
    });
  });
}

function renderTrend(trend, entries) {
  $('trend-delta').textContent = trend && trend.delta !== null && trend.delta !== undefined
    ? `${trend.delta >= 0 ? '+' : ''}${trend.delta} since last` : 'no history';
  const svg = $('sparkline');
  if (!entries || entries.length < 2) { svg.innerHTML = '<text x="150" y="32" fill="#8b93a5" text-anchor="middle" font-size="12">record a trend via Refresh</text>'; return; }
  const scores = entries.map(e => e.score);
  const min = Math.min(...scores), max = Math.max(...scores);
  const range = Math.max(1, max - min);
  const w = 300, h = 60, pad = 4;
  const pts = scores.map((s, i) => {
    const x = pad + (i / (scores.length - 1)) * (w - 2 * pad);
    const y = h - pad - ((s - min) / range) * (h - 2 * pad);
    return [x, y];
  });
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  svg.innerHTML = `<path d="${path}" fill="none" stroke="#5eead4" stroke-width="2"/>` +
    pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="2.5" fill="#5eead4"/>`).join('');
}

$('refresh').addEventListener('click', async () => {
  await fetch('/api/refresh', { method: 'POST' });
  load();
});
load();

// Live refresh via SSE
try {
  const es = new EventSource('/api/events');
  es.addEventListener('message', () => load());
} catch (e) { /* SSE unsupported */ }
