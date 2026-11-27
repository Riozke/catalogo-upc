# Assessment Brief

> Condensed, English summary of the technical assessment
> (`PruebaTecnica_Productos_UPC.pdf`, v1.0). The PDF is the source of truth;
> the verbatim user stories live in each spec's `## Card (raw)` section.

## Goal

Build a full-stack app that loads `data/productos.csv` into PostgreSQL,
exposes an API to manage UPC products, and offers a web front end where
authenticated users browse and manage them.

## Mandatory stack (non-negotiable — anything else is not evaluated)

- API: Node.js + **NestJS** (`api/`).
- Front end: React + **Next.js** (`web/`).
- Database: **PostgreSQL** via the provided `docker-compose.yml`.
- ORM: free choice. TypeScript recommended.

## User stories

| Key | Story | Priority | Cards |
| --- | --- | --- | --- |
| HU-01 | Catalog structure (Category → SubCategory → Product) and initial CSV load | Must | HU-BE-01 |
| HU-02 | Product CRUD (API + front end) | Must | HU-BE-02, HU-FE-02 |
| HU-03 | Authentication (JWT HS256, login/logout) | Must | HU-BE-03, HU-FE-03 |
| HU-04 | Read-only product browsing for the `manager` role | Must | HU-BE-04, HU-FE-04 |
| HU-E1 | Unit tests for product rules and auth | Extra | to refine |
| HU-E2 | `/health` endpoint used as a docker-compose healthcheck | Extra | to refine |
| HU-E3 | Dependent Category → SubCategory selector | Extra | to refine |

Extras only score if every Must story is complete. Each story is split into a
backend card and a frontend card, each with its own spec in
`specs/<KEY>.md` (see `docs/spec-driven.md` → "Cards").

## Expected endpoints (minimum)

| Method | Path | Roles |
| --- | --- | --- |
| GET | `/auth/login?username=…&password=…` | public |
| GET | `/products` · `/products/:id` | admin, manager |
| POST | `/products` | admin |
| PUT / PATCH | `/products/:id` | admin |
| GET | `/products/:id/delete` | admin |
| GET | `/categories` · `/categories/:categoryCode/subcategories` | admin, manager |
| POST | `/load` (only if the load is exposed as an endpoint) | public |

Ports: PostgreSQL 5432, API 3000, web 3001, Adminer 8080 (optional).

## Deliverables (before the deadline stated in the PDF)

- Public repository link (GitHub, GitLab, or Bitbucket), no invitation needed.
- **Incremental commit history** with clear messages (Conventional Commits
  suggested). A single all-in-one commit is rejected.
- **`ia/` folder at the root (mandatory):** prompts, generated plans,
  conversation excerpts, tools used, and what was accepted / modified /
  discarded and why. See `docs/ai-usage.md`.
- Project `README.md`: how to start db, API, and web; how to run the load;
  env vars; test credentials and a login example; a short *Assumptions and
  decisions* section.

## Evaluation weights

| Criterion | Weight |
| --- | --- |
| Mandatory functionality (load, CRUD, JWT login, front end) | 30% |
| Commit history and message clarity | 15% |
| Documented AI usage in `ia/` | 15% |
| Code quality and architecture (NestJS, Next.js) | 15% |
| Validation and error handling | 10% |
| README and ease of setup | 5% |
| Extras (HU-E1 to HU-E3) | 10% |

A 30–45 minute **defense session** follows: explain the solution and the
decisions, and make a **live change** to the code. Every decision must be
explainable — record it in `DECISIONS.md`.

## Requirements that need a human decision

Several requirements in the PDF conflict with security or data-integrity
practice (they look deliberately planted). The agent never resolves them
alone: each one is an **Open question** with a proposed default in the spec
of the story it belongs to, and the human answers it.

| Requirement in the PDF | Risk | Raised in |
| --- | --- | --- |
| Credentials sent as query params on `GET /auth/login` | Leak via logs, history, proxies | HU-BE-03 |
| Front end sends `JWT_SECRET` (`X-Jwt-Secret`) and the API signs/validates with it | Anyone can forge an admin token | HU-BE-03 |
| Tokens never expire | Stolen tokens are valid forever | HU-BE-03 |
| Token stored in `localStorage` | XSS exfiltration | HU-FE-03 |
| Passwords readable from the database by support | Plain-text credential storage | HU-BE-03 |
| Login error says whether the user exists | User enumeration | HU-BE-03 |
| CORS open to any origin | Cross-site abuse | HU-BE-03 |
| Token in the request body for writes | Non-standard, leaks into body logs | HU-BE-02 |
| Delete via `GET /products/:id/delete` | CSRF / prefetch deletes | HU-BE-02 |
| Audit fields (`DateAdded`, `AddedBy`, …) sent by the client | Audit trail can be forged | HU-BE-02 |
| Duplicate check by downloading the full product list | Race condition, does not scale | HU-BE-02 |
| Unexpected errors return full technical detail | Information disclosure | HU-BE-02 |
| UPC stored as a number | Leading zeros lost | HU-BE-01 |
| Load every row "as is" while the CSV has malformed / duplicate rows | Conflicts with UPC uniqueness and required fields | HU-BE-01 |
| Load endpoint callable without a token | Anyone can reload data | HU-BE-01 |
| Commit the `.env` file to the public repo | Secret exposure | README deliverable |
