# Git Workflow

> The commit history is graded (15%). Small, incremental, well-described
> commits are part of the deliverable.

## Branches

| Branch | Purpose | Rules |
| --- | --- | --- |
| `main` | Integration and delivery branch (the public repo's default) | Never commit product code directly; only harness bookkeeping at session exit |
| `feature/<KEY>-<slug>` | One card (`feature/HU-BE-02-products-api`, `feature/HU-FE-02-products-ui`) | From `main`, merged back to `main` |
| `fix/<KEY>-<slug>` | A bug (`fix/TD-2-utc-dates`) | From `main`, merged back to `main` |
| `chore/<slug>` | Tooling / harness work with no story | From `main`, merged back to `main` |

Kebab-case slugs. `make branch KEY=HU-BE-01 SLUG=initial-load` creates the
branch; `make spec-new` does it too.

## Card linking (automated)

The `prepare-commit-msg` hook runs `scripts/story-ref.sh`, which appends a
`Refs: <KEY>` trailer (e.g. `Refs: HU-BE-02`) derived from the branch name. No-op on keyless
branches; never duplicates an existing key.

## Conventional Commits (enforced by commitlint)

```
<type>(<scope>): <imperative subject, lowercase, no trailing period>
```

- Types: `feat fix refactor test docs chore perf ci build revert`.
- Scopes: backend `api`, `products`, `auth`, `categories`, `load`, `db`;
  frontend `web`; root `harness`, `specs`, `docs`, `ia`.
- `!` after the type/scope for breaking changes.

Examples:

```
feat(products): add POST /products with required-field validation
feat(auth): add JWT HS256 login
fix(web): show an error when the UPC code already exists
```

## Hygiene

- One task ≈ one commit: commit as each task's verification passes.
- **Single-layer commits (enforced):** a commit touches `api/` or `web/`,
  never both — `scripts/layer-guard.sh` runs in the pre-commit hook. Root
  files (docs, specs, lockfile) may ride along with either. Backend task
  first (`feat(products): add POST /products`), then the frontend task that
  consumes its contract (`feat(web): add the product form`).
- The pre-commit hook (lint-staged + registration guard) is never bypassed
  with `--no-verify`.
- `make check` before merging to `main` and before pushing.
- Never commit secrets (see `docs/assessment.md` about the `.env` request).
- Merge card branches into `main` with `git merge --no-ff` so each card
  stays visible as a unit in the history. Merge the backend card before
  starting its frontend sibling.
- Push to the public remote often; commits after the deadline do not count.
