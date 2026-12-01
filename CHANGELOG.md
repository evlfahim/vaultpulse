# Changelog

All notable changes to this project are documented here.

## [0.1.0] - 2026-12-02

First public release.

### Added
- Vault scan: parses markdown notes — links, frontmatter, headings, mtime.
- Health score 0–100 with severity breakdown (critical / error / warning / info) and per-category scores.
- Issue detection: broken links, orphan notes, stale/unreviewed notes, missing frontmatter, oversized notes without headings, dump pages, unsourced claims (per sentence).
- One-click tidy queue: prioritized, grouped actions with one-line reasons and a persisted done toggle.
- Incremental re-scan on file changes (mtime tracking).
- Trend tracking: local JSON score history with sparkline in the dashboard.
- CLI report (`scan`, `export`, `watch`) and local web dashboard (static, SSE live reload).
- Export tidy queue as a markdown checklist into the vault.
- Plugin-ready pure-TypeScript core with zero Obsidian imports.
