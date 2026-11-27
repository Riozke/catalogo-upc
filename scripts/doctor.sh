#!/usr/bin/env bash
# Validates the harness is well-formed. Part of `make check`. No network needed.
set -euo pipefail
cd "$(dirname "$0")/.."

fail=0
ok()  { printf "  \033[32m✔\033[0m %s\n" "$1"; }
err() { printf "  \033[31mx\033[0m %s\n" "$1"; fail=1; }

echo "Harness — required files:"
for f in AGENTS.md CLAUDE.md STARTUP.md PROGRESS.md DECISIONS.md JOURNAL.md \
         feature_list.json README.md Makefile .nvmrc .env.example package.json \
         docker-compose.yml data/productos.csv \
         api/package.json api/src/config.ts web/package.json web/src/config.ts \
         ia/README.md \
         docs/architecture.md docs/git-workflow.md docs/session-exit-checklist.md \
         docs/engineering-standards.md docs/integrations.md docs/business-rules.md \
         docs/task-intake.md docs/spec-driven.md docs/ai-usage.md \
         specs/_template.md specs/_example.md specs/_example-fe.md \
         scripts/doctor.sh scripts/spec-validate.sh scripts/spec-intake.sh \
         scripts/spec-branch.sh scripts/story-ref.sh scripts/registration-guard.sh \
         scripts/layer-guard.sh \
         .husky/prepare-commit-msg .husky/pre-commit .husky/commit-msg; do
  [ -f "$f" ] && ok "$f" || err "missing $f"
done

echo "Harness — registration guard:"
if [ -x scripts/registration-guard.sh ] && grep -q "registration-guard.sh" .husky/pre-commit; then
  ok "scripts/registration-guard.sh is executable and wired into .husky/pre-commit"
else
  err "registration-guard.sh missing/not executable, or not wired into .husky/pre-commit"
fi

if [ -x scripts/layer-guard.sh ] && grep -q "layer-guard.sh" .husky/pre-commit; then
  ok "scripts/layer-guard.sh is executable and wired into .husky/pre-commit"
else
  err "layer-guard.sh missing/not executable, or not wired into .husky/pre-commit"
fi

echo "Harness — feature_list.json:"
if node -e '
  const fs = require("fs");
  const f = require("./feature_list.json");
  if (!Array.isArray(f.features) || f.features.length < 3) process.exit(1);
  const states = new Set(f.rules.state_machine);
  const ids = new Set(f.features.map((x) => x.id));
  const journal = fs.existsSync("./JOURNAL.md") ? fs.readFileSync("./JOURNAL.md", "utf8") : "";
  let active = 0;
  for (const x of f.features) {
    if (!x.id || !x.behavior || !x.verification || !x.state) process.exit(2);
    if (!states.has(x.state)) process.exit(3);
    if (!Array.isArray(x.depends_on)) process.exit(4);
    if (!["api", "web", "repo"].includes(x.layer)) process.exit(8);
    if (x.state === "active") active++;
    if (x.state === "passing" && !x.evidence) process.exit(5);
    for (const d of x.depends_on) if (!ids.has(d) && !journal.includes(d)) process.exit(7);
  }
  if (active > (f.rules.wip_limit ?? 1)) process.exit(6);
'; then
  ok "feature_list.json valid (≥3 features, legal states, layer api|web|repo, WIP≤1, passing⇒evidence, deps resolve vs list ∪ JOURNAL.md)"
else
  err "feature_list.json invalid or incomplete (missing layer, or a depends_on id is neither live nor archived in JOURNAL.md)"
fi

echo "Harness — secrets:"
if [ -f .env ] && git check-ignore .env >/dev/null 2>&1; then
  ok ".env present and git-ignored"
elif [ ! -f .env ]; then
  ok ".env absent (run 'make env' to create it)"
else
  err ".env exists but is NOT git-ignored — credential leak risk"
fi
if grep -RqsE 'ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}' .env.example .github ia 2>/dev/null; then
  err "a real token appears committed in an env template, workflow, or the ia/ log"
else
  ok "no real tokens in env templates / workflows / ia/"
fi

echo "Harness — code conventions (docs/engineering-standards.md):"
# Comment-only mentions are allowed; real code usage is caught.
SRC_GLOB="api/src web/src"
# shellcheck disable=SC2086
if grep -rn "process\.env" $SRC_GLOB --include='*.ts' --include='*.tsx' 2>/dev/null \
  | grep -vE '/config\.ts:' \
  | grep -vE '\.(spec|test)\.' \
  | grep -vE ':[0-9]+:[[:space:]]*(//|/\*|\*)'; then
  err "process.env used outside each workspace's src/config.ts — centralize env access"
else
  ok "env access centralized in api/src/config.ts and web/src/config.ts"
fi
# shellcheck disable=SC2086
if grep -rn "console\.log" $SRC_GLOB --include='*.ts' --include='*.tsx' 2>/dev/null \
  | grep -vE '\.(spec|test)\.'; then
  err "console.log found in source — use the Nest Logger / remove it"
else
  ok "no console.log in source"
fi

echo "Harness — language (AGENTS.md: committed artifacts are English):"
# Stopwords unambiguous in Spanish that collide with neither English nor
# identifiers. Exempt: a spec's "## Card (raw)" block and "**Answer:**" lines
# (verbatim human words), ia/prompts/ (verbatim prompts), this script, and
# the lockfile.
es_words='que|para|con|los|las|una|este|esta|esto|estos|estas|cuando|donde|desde'
es_words="$es_words|aunque|pero|porque|tambien|también|segun|según|hacia|mismo"
es_words="$es_words|cada|entre|hasta|nunca|siempre|debe|puede|hace|tiene|estan"
es_words="$es_words|están|fue|hay|muy|mas|más|del|por|ser|nuestro|ellos|de"
lang_hits=""
while IFS= read -r f; do
  [ -f "$f" ] || continue
  case "$f" in
    scripts/doctor.sh|package-lock.json|ia/prompts/*) continue ;;
    specs/*.md)
      body="$(awk '
        /^## Card \(raw\)/ { skip = 1; next }
        /^## / { skip = 0 }
        skip { next }
        /\*\*Answer:\*\*/ { next }
        { printf "%s:%d: %s\n", FILENAME, FNR, $0 }
      ' "$f")" ;;
    *) body="$(awk '{ printf "%s:%d: %s\n", FILENAME, FNR, $0 }' "$f")" ;;
  esac
  hit="$(printf '%s\n' "$body" | grep -iE "\b($es_words)\b" || true)"
  [ -n "$hit" ] && lang_hits="$lang_hits$hit"$'\n'
done <<< "$(git ls-files '*.md' '*.ts' '*.tsx' '*.js' '*.mjs' '*.sh' '*.json' '*.yml' '*.yaml' '.gitignore' '.env.example' Makefile Dockerfile 2>/dev/null)"
lang_hits="$(printf '%s' "$lang_hits" | grep -v '^$' || true)"
if [ -n "$lang_hits" ]; then
  printf '%s\n' "$lang_hits" | head -20 | sed 's/^/      /'
  err "non-English text in committed artifacts — write them in English (AGENTS.md)"
else
  ok "committed artifacts are English (exempt: spec Card (raw), Answer: fields, ia/prompts/)"
fi

echo "Harness — toolchain:"
command -v node >/dev/null 2>&1 && ok "node $(node --version)" || err "node not found"
command -v npm >/dev/null 2>&1 && ok "npm $(npm --version)" || err "npm not found"
if command -v docker >/dev/null 2>&1; then ok "docker available"; else printf "  · docker not found (only needed for 'make db-up')\n"; fi

[ "$fail" -eq 0 ] && echo "doctor: OK" || { echo "doctor: FAILED"; exit 1; }
