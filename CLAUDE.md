# CLAUDE.md

This harness is designed for Claude Code. Working instructions live in
**[AGENTS.md](./AGENTS.md)** — read it first (it is the router). Do not
duplicate rules here.

Session routine shortcuts:

1. Entry: `PROGRESS.md` → `DECISIONS.md` → `make check` → next feature in `feature_list.json`.
2. WIP=1, "done" = the `verification` command passes. Tasks are `api` / `web` / `repo`: backend implements the spec's API contract first, frontend consumes it; never mix `api/` and `web/` in one commit.
3. Git: branch from `main` (`feature/HU-…`, `fix/…`), Conventional Commits — see `docs/git-workflow.md`.
4. Exit: update state → log AI usage in `ia/` → `make check` → commit → `docs/session-exit-checklist.md`.
