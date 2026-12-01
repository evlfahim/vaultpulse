# VaultPulse

> A local-first vault health pulse that turns graph, stale links and unreviewed notes into a one-click tidy queue of concrete actions instead of a passive graph view.

Task: VaultPulse: local-first vault health pulse that turns graph, stale links and unreviewed notes into a one-click tidy queue; better than graph views by ending in actions, later an Obsidian plugin #obsidian #web _(idea from Jarvis)_

## Why it is better than what exists
- Graph views that show structure but never ask for action
- Vault Health Auditor's score/dashboard without a prioritized action queue
- Skill-based workflows that require manual invocation instead of a persistent pulse
- MCP servers that expose data but no tidy-up loop

## Features
- Vault scan: parse all markdown notes, links, frontmatter, headings, mtime
- Health score 0-100 with severity breakdown (info/warning/error/critical)
- Issue detection: broken links, orphan notes, stale/unreviewed notes, missing frontmatter, oversized notes without headings, dump pages, unsourced claims
- One-click tidy queue: prioritized, grouped actions (fix link, review note, promote, add summary) each with a one-line reason and a 'done' toggle
- Incremental re-scan on file changes (watch mode)
- Trend tracking: score history stored locally (JSON) with sparkline
- CLI report (terminal) and local web dashboard (static, no paid services)
- Export tidy queue as markdown checklist for the vault
- Plugin-ready core: pure TypeScript engine with no Obsidian imports, UI as thin shell

## Stack
TypeScript + Node (tsx/vitest), core engine separate from UI; local web dashboard via plain HTML/JS served by a tiny Node server (no build toolchain beyond esbuild); data stored in local JSON files

## Becoming a plugin
Core logic lives in src/core (pure TS, zero Obsidian imports). Obsidian plugin wraps it: plugin main.ts imports the engine, scans via vault API, renders the tidy queue in a sidebar/ribbon view and a command palette action 'VaultPulse: Tidy queue'. Same engine powers the CLI and web dashboard.

## Steps
- [x] 1. Scaffold project: npm init, install typescript, vitest, tsx, esbuild; add tsconfig and vitest config
- [x] 2. Write core types (Note, Link, Issue, TidyAction, VaultReport) and a sample fixture vault under test/fixtures
- [x] 3. Implement scanner: read markdown files, extract links, frontmatter, headings, mtime; unit test with fixtures
- [x] 4. Implement issue detectors (broken links, orphans, stale notes, missing frontmatter, long notes, dump pages, unsourced claims) with unit tests
- [x] 5. Implement health score + severity breakdown + category scores; unit test scoring math
- [x] 6. Implement tidy queue builder: rank issues into one-click actions with reasons and done-state persistence
- [x] 7. Implement incremental scan: track file mtimes, re-scan only changed notes; unit test
- [x] 8. Implement trend store: append score history to local JSON; unit test
- [x] 9. Build CLI: `vaultpulse scan <vault>` prints score, issues, and tidy queue; add smoke test
- [x] 10. Build local web dashboard: static page + tiny Node server serving report JSON; verify with curl
- [x] 11. Add export command: write tidy queue as markdown checklist into vault
- [x] 12. Add watch mode: re-scan on file change and refresh dashboard
- [x] 13. Write README: how to run CLI/dashboard, how to turn it into an Obsidian plugin, architecture diagram
- [x] 14. Add friendly error handling for missing vault path and EADDRINUSE, plus a proper --help flag with exit code 0
- [x] 15. Fix package.json bin to point at a built JS entry (or document tsx requirement) and gitignore .vaultpulse/ in fixture vault
- [ ] 16. Make /api/toggle honor an explicit done field in the request body
- [ ] 17. Tighten the unsourced-claim detector to flag individual sentences/paragraphs instead of whole note bodies
