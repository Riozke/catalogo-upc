.DEFAULT_GOAL := help
SHELL := /bin/bash

# ── Harness (see AGENTS.md) ───────────────────────────────────────────────────
# Stable command surface for agent sessions. Keep target names stable —
# AGENTS.md, STARTUP.md, and feature_list.json reference them by name.

help: ## List available commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example if missing
	@test -f .env || (cp .env.example .env && echo "Created .env from .env.example")

setup: env ## Install dependencies (npm workspaces: api + web) and git hooks
	npm install

db-up: ## Start PostgreSQL 16 (Docker) and wait until it is healthy
	docker compose up -d --wait db

api-up: ## Build and start the API container behind the "app" profile and wait until /health is healthy
	docker compose --profile app up -d --wait api

db-down: ## Stop PostgreSQL (data volume is kept)
	docker compose down

db-reset: ## Drop the database volume and start from scratch
	docker compose down -v

migrate: ## Run pending TypeORM migrations (needs make db-up)
	npm run migrate -w api

load: ## Load data/productos.csv into the database (needs make db-up and make migrate)
	npm run load -w api

migration-generate: ## Generate a migration from entity changes: make migration-generate NAME=CreateCatalog
	@test -n "$(NAME)" || { echo "usage: make migration-generate NAME=<PascalCaseName>"; exit 2; }
	npm run migration:generate -w api -- src/db/migrations/$(NAME)

migration-revert: ## Revert the last executed migration
	npm run migration:revert -w api

dev-api: ## Run the API in watch mode (http://localhost:3000)
	npm run dev:api

dev-web: ## Run the web app in dev mode (http://localhost:3001)
	npm run dev:web

dev: ## Run API and web together
	npm run dev

build: ## Production build of api and web
	npm run build

lint: ## Lint api (oxlint) and web (eslint)
	npm run lint

typecheck: ## tsc --noEmit in api and web
	npm run typecheck

test: ## Run all offline unit tests (Jest, api)
	npm test

harness-selftest: ## Self-tests of the harness scripts (temp git repos, no network)
	@bash scripts/registration-guard.sh --self-test
	@bash scripts/spec-validate.sh --self-test
	@bash scripts/spec-intake.sh --self-test
	@bash scripts/spec-branch.sh --self-test
	@bash scripts/story-ref.sh --self-test
	@bash scripts/layer-guard.sh --self-test

branch: ## Create/switch the branch for a card: make branch KEY=HU-BE-01 [SLUG=initial-load] [TYPE=feature|fix|chore]
	@test -n "$(KEY)" || { echo "usage: make branch KEY=<KEY> [SLUG=short-desc]"; exit 2; }
	@bash scripts/spec-branch.sh "$(KEY)" "$(SLUG)" "$(or $(TYPE),feature)"

spec-new: ## Ensure the card's branch, then scaffold its spec: make spec-new KEY=HU-BE-01 [SLUG=initial-load]
	@test -n "$(KEY)" || { echo "usage: make spec-new KEY=<KEY> [SLUG=short-desc]"; exit 2; }
	@bash scripts/spec-branch.sh "$(KEY)" "$(SLUG)"
	@test ! -f "specs/$(KEY).md" || { echo "specs/$(KEY).md already exists"; exit 1; }
	@sed -e 's/<KEY>/$(KEY)/g' specs/_template.md > "specs/$(KEY).md"
	@case "$(KEY)" in \
	  *-BE-*) sed -i -e 's/^Layer: .*/Layer: api/' -e "s/^Sibling: .*/Sibling: $$(echo '$(KEY)' | sed 's/-BE-/-FE-/')/" "specs/$(KEY).md" ;; \
	  *-FE-*) sed -i -e 's/^Layer: .*/Layer: web/' -e "s/^Sibling: .*/Sibling: $$(echo '$(KEY)' | sed 's/-FE-/-BE-/')/" "specs/$(KEY).md" ;; \
	esac
	@echo "Created specs/$(KEY).md — paste the story under '## Card (raw)' (docs/spec-driven.md)"

spec-check: ## Validate the spec example + all specs in specs/
	@bash scripts/spec-validate.sh --all

spec-intake: ## Gate: insert an ACCEPTED spec's tasks into feature_list.json (SPEC=specs/KEY.md)
	@test -n "$(SPEC)" || { echo "usage: make spec-intake SPEC=specs/<KEY>.md"; exit 2; }
	@bash scripts/spec-intake.sh "$(SPEC)"

doctor: ## Validate harness structure and tooling
	@bash scripts/doctor.sh

check-api: ## Backend gate for an api task: lint + typecheck + unit tests + build (api/)
	npm run lint -w api
	npm run typecheck -w api
	npm test -w api
	npm run build -w api

check-web: ## Frontend gate for a web task: lint + typecheck + test + build (web/)
	npm run lint -w web
	npm run typecheck -w web
	npm test -w web
	npm run build -w web

check: doctor spec-check lint typecheck test ## Full verification (done gate)
	@echo "✔ check OK"

.PHONY: help env setup db-up api-up db-down db-reset migrate load migration-generate \
        migration-revert dev-api dev-web dev build lint \
        typecheck test check-api check-web harness-selftest branch spec-new spec-check spec-intake \
        doctor check
