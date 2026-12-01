# VaultPulse

A local-first vault health pulse. It scans a markdown vault (notes, links, frontmatter, headings, mtimes), computes a 0–100 health score with a severity breakdown, and turns the findings into a **one-click tidy queue** of concrete actions — instead of a passive graph view.

No paid services, no accounts, no network. Everything runs locally on your machine.

## Why it is better than graph views

- Graph views show structure but never ask for action. VaultPulse ends in a prioritized, checkable action queue.
- Vault Health Auditor-style dashboards give a score but no prioritized queue. VaultPulse ranks issues into one-click actions with a one-line reason each.
- Skill-based workflows require manual invocation. VaultPulse is a persistent pulse: CLI, web dashboard, and (later) an Obsidian plugin share the same engine.
- MCP servers expose data but no tidy-up loop. VaultPulse closes the loop: scan → score → issues → tidy queue → done.

## Features

- **Vault scan** — parses all markdown notes: links, frontmatter, headings, mtime.
- **Health score 0–100** with severity breakdown (critical / error / warning / info) and per-category scores.
- **Issue detection** — broken links, orphan notes, stale/unreviewed notes, missing frontmatter, oversized notes without headings, dump pages, unsourced claims.
- **One-click tidy queue** — prioritized, grouped actions (fix link, review note, promote, add summary), each with a one-line reason and a done toggle (persisted locally).
- **Incremental re-scan** — only changed notes are re-parsed (mtime tracking).
- **Trend tracking** — score history stored in local JSON with a sparkline in the dashboard.
- **CLI report** (terminal) and **local web dashboard** (static, no build toolchain beyond esbuild).
- **Export** — write the tidy queue as a markdown checklist into the vault.
- **Watch mode** — re-scan on file change; dashboard auto-refreshes via SSE.
- **Plugin-ready core** — pure TypeScript engine with zero Obsidian imports; UI is a thin shell.

## Requirements

- Node.js 20+ (developed on Node 22)
- npm

## Install

```bash
npm install
```

## Run the CLI

```bash
# Scan a vault and print score, issues and tidy queue
npm run scan -- <path/to/vault>

# JSON output
npx tsx src/cli/main.ts scan <path/to/vault> --json

# Export the tidy queue as a markdown checklist into the vault
npx tsx src/cli/main.ts export <path/to/vault>

# Watch a vault and re-scan on change
npx tsx src/cli/main.ts watch <path/to/vault>
```

The CLI is also exposed as a bin (`vaultpulse`) via `package.json`. Build first (`npm run build`), then `npm link` and run `vaultpulse scan <vault>` directly — the bin points at the bundled `dist/cli/main.js` (plain Node, no tsx needed). Without linking, `npx tsx src/cli/main.ts ...` works from a checkout.

Try it against the bundled fixture vault:

```bash
npm run scan -- test/fixtures/vault
```

## Run the web dashboard

```bash
npm run serve -- <path/to/vault> --port 4173
```

Then open http://localhost:4173. The dashboard shows:

- health score, severity pills, per-category bars
- score trend sparkline (recorded via the refresh button)
- tidy queue with done-toggle checkboxes
- full issues list

It watches the vault and reloads automatically on changes (SSE).

## How it works

```
┌────────────────────────────────────────────────────────────┐
│                        VaultPulse                          │
│                                                            │
│  ┌──────────────┐   ┌──────────────┐   ┌───────────────┐   │
│  │  CLI (tsx)   │   │  Web server  │   │  Obsidian     │   │
│  │  src/cli     │   │  src/web     │   │  plugin (later)│  │
│  └──────┬───────┘   └──────┬───────┘   └───────┬───────┘   │
│         │                  │                   │           │
│         └──────────────────┼───────────────────┘           │
│                            ▼                               │
│              ┌──────────────────────────┐                  │
│              │   Core engine (pure TS)  │                  │
│              │   src/core — no Obsidian │                  │
│              │   imports, no I/O beyond │                  │
│              │   fs reads of the vault  │                  │
│              └──────────────────────────┘                  │
│                                                            │
│  scan → detect → score → tidy queue → trend → export       │
└────────────────────────────────────────────────────────────┘
```

### Architecture

- `src/core/` — pure TypeScript engine. No Obsidian imports, no framework.
  - `types.ts` — Note, Link, Issue, TidyAction, VaultReport
  - `frontmatter.ts` — frontmatter parsing
  - `scanner.ts` — vault scan: markdown files, links, frontmatter, headings, mtime
  - `detectors.ts` — issue detection (broken links, orphans, stale notes, missing frontmatter, long notes, dump pages, unsourced claims)
  - `score.ts` — health score 0–100, severity counts, category scores
  - `tidy.ts` — tidy queue builder + done-state persistence
  - `incremental.ts` — mtime-tracked incremental re-scan
  - `trend.ts` — local JSON score history + summary
  - `export.ts` — markdown checklist export
  - `watch.ts` — debounced recursive fs.watch + incremental re-scan
- `src/cli/` — terminal UI (`scan`, `export`, `watch`)
- `src/web/` — tiny Node http server + static dashboard (`public/`), SSE live reload
- `test/` — vitest unit tests + fixture vault (`test/fixtures/vault`)

Data is stored locally inside the vault under `.vaultpulse/` (`done.json`, `trend.json`, `tidy-queue.md`).

## Turning it into an Obsidian plugin

The core is already plugin-ready: it has zero Obsidian imports. To build the plugin:

1. Create the plugin folder (e.g. `.obsidian/plugins/vaultpulse/`) with `manifest.json`, `main.js`, `styles.css`.
2. In `main.ts`, import the engine from `src/core` (bundle with esbuild/rollup):
   ```ts
   import { scanVault, detectIssues, healthScore, buildTidyQueue } from 'vaultpulse-core';
   ```
3. Use the vault API to enumerate notes (`app.vault.getMarkdownFiles()`), pass the vault path to the engine, and render the tidy queue in a sidebar view (`ItemView`) or a ribbon icon.
4. Add a command palette action `VaultPulse: Tidy queue` that opens the sidebar view.
5. Persist done-state via `app.vault.adapter` (or the existing `.vaultpulse/done.json`).

The same engine powers CLI, web dashboard and the plugin — one source of truth.

## Development

```bash
npm test          # vitest
npm run typecheck # tsc --noEmit
npm run build     # esbuild bundle of the core
```

## License

MIT
