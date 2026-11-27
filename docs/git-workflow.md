# Git Workflow

> The commit history is graded (15%). Small, incremental, well-described
> commits are part of the deliverable.

## Branches

| Branch | Purpose | Rules |
| --- | --- | --- |
| `main` | Integration and delivery branch (the public repo's default) | Never commit product code directly; only harness bookkeeping at session exit |
| `feature/<KEY>-<slug>` | One user story (`feature/HU-01-initial-load`) | From `main`, merged back to `main` |
| `fix/<KEY>-<slug>` | A bug (`fix/TD-2-utc-dates`) | From `main`, merged back to `main` |
| `chore/<slug>` | Tooling / harness work with no story | From `main`, merged back to `main` |

Kebab-case slugs. `make branch KEY=HU-01 SLUG=initial-load` creates the
branch; `make spec-new` does it too.

## Story linking (automated)

The `prepare-commit-msg` hook runs `scripts/story-ref.sh`, which appends a
`Refs: <KEY>` trailer derived from the branch name. No-op on keyless
branches; never duplicates an existing key.

## Conventional Commits (enforced by commitlint)

```
<type>(<scope>): <imperative subject, lowercase, no trailing period>
```

- Types: `feat fix refactor test docs chore perf ci build revert`.
- Scopes: `api`, `web`, `products`, `auth`, `categories`, `load`, `db`,
  `harness`, `ia`.
- `!` after the type/scope for breaking changes.

Examples:

```
feat(products): add POST /products with required-field validation
feat(auth): add JWT HS256 login
fix(web): show an error when the UPC code already exists
```

## Hygiene

- One logical change per commit; commit as each task's verification passes.
- The pre-commit hook (lint-staged + registration guard) is never bypassed
  with `--no-verify`.
- `make check` before merging to `main` and before pushing.
- Never commit secrets (see the HU-03 open question about `.env`).
- Merge story branches into `main` with `git merge --no-ff` so each story
  stays visible as a unit in the history.
- Push to the public remote often; commits after the deadline do not count.
