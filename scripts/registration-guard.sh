#!/usr/bin/env bash
# Blocks commits that change tracked files without a corresponding
# feature_list.json registration. A commit is allowed only if:
#   (a) it stages a change to feature_list.json itself (intake / activate /
#       close a feature), or
#   (b) a feature is already "active" in the last commit's feature_list.json
#       (this commit is in-flight work under that WIP=1 slot), or
#   (c) every staged file is in the exemption list (lockfile bumps, env
#       templates, harness-bookkeeping docs, AI-usage log — never product code), or
#   (d) every remaining staged specs/*.md file's staged content has
#       "Status: draft" or "Status: done" — or, for a deleted spec, had it
#       (drafting, replacing, or closing out a plan is bookkeeping;
#       accepted/in-progress specs move with feature_list.json via spec-intake).
# Invoked by .husky/pre-commit. No network needed.
# Usage:
#   scripts/registration-guard.sh check        run the guard (default)
#   scripts/registration-guard.sh --self-test
set -euo pipefail
cd "${REPO_DIR:-"$(dirname "$0")/.."}"

# PROGRESS/JOURNAL/DECISIONS are session-exit bookkeeping and ia/ is the
# AI-usage log the assessment requires; they legitimately change with no
# feature active. Everything else still needs registration.
EXEMPT_RE='^(package-lock\.json|\.env\.example|PROGRESS\.md|JOURNAL\.md|DECISIONS\.md|ia/.*)$'

spec_bookkeeping_only() {
  case "$1" in
    specs/*.md) ;;
    *) return 1 ;;
  esac
  # Staged content, or — for a deleted spec — the content being removed.
  { git show ":$1" 2>/dev/null || git show "HEAD:$1" 2>/dev/null; } \
    | grep -qE '^Status:[[:space:]]*(draft|done)[[:space:]]*$'
}

has_active_feature() {
  git show "$1:feature_list.json" 2>/dev/null | node -e '
    let data = "";
    process.stdin.on("data", (d) => (data += d));
    process.stdin.on("end", () => {
      try {
        const f = JSON.parse(data);
        process.exit(Array.isArray(f.features) && f.features.some((x) => x.state === "active") ? 0 : 1);
      } catch {
        process.exit(1);
      }
    });
  '
}

check() {
  git rev-parse -q --verify MERGE_HEAD >/dev/null 2>&1 && { echo "registration-guard: merge commit, skipping"; return 0; }

  staged="$(git diff --cached --name-only)"
  [ -z "$staged" ] && return 0

  non_exempt="$(echo "$staged" | grep -vE "$EXEMPT_RE" || true)"
  [ -z "$non_exempt" ] && return 0

  still_pending=""
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    spec_bookkeeping_only "$f" && continue
    still_pending="$still_pending$f"$'\n'
  done <<<"$non_exempt"
  non_exempt="$(printf '%s' "$still_pending" | sed '/^$/d')"
  [ -z "$non_exempt" ] && return 0

  echo "$staged" | grep -qx "feature_list.json" && return 0

  git rev-parse -q --verify HEAD >/dev/null 2>&1 && has_active_feature HEAD && return 0

  cat >&2 <<'EOF'
x registration-guard: this commit changes tracked files, but no feature is
  'active' in feature_list.json and this commit doesn't touch feature_list.json
  either. Every change must be registered (see docs/task-intake.md):
    - add/activate a feature entry in feature_list.json, or
    - stage the feature_list.json update in this same commit.
  Only bypass with 'git commit --no-verify' if you are certain this is exempt.
EOF
  return 1
}

self_test() {
  echo "registration-guard self-test:"
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  git -C "$tmp" init -q -b main
  export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t

  echo '{"features":[{"id":"F1","state":"not_started"}]}' > "$tmp/feature_list.json"
  echo hello > "$tmp/a.txt"
  git -C "$tmp" add feature_list.json a.txt
  git -C "$tmp" commit -qm init

  echo changed > "$tmp/a.txt"
  git -C "$tmp" add a.txt
  if REPO_DIR="$tmp" bash "$0" check >/dev/null 2>&1; then echo "  x allowed an unregistered change"; exit 1; fi
  echo "  ✔ blocks a change with no active feature and no feature_list.json touch"
  git -C "$tmp" restore --staged a.txt

  echo '{"features":[{"id":"F1","state":"active"}]}' > "$tmp/feature_list.json"
  git -C "$tmp" add feature_list.json a.txt
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked a registering commit"; exit 1; }
  echo "  ✔ allows a commit that stages feature_list.json itself"
  git -C "$tmp" commit -qm register

  echo more >> "$tmp/a.txt"
  git -C "$tmp" add a.txt
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked a commit while a feature is active"; exit 1; }
  echo "  ✔ allows follow-up commits while a feature is 'active'"
  git -C "$tmp" commit -qm work

  echo '{"features":[{"id":"F1","state":"passing","evidence":"x"}]}' > "$tmp/feature_list.json"
  git -C "$tmp" add feature_list.json
  git -C "$tmp" commit -qm close

  echo lockbump > "$tmp/package-lock.json"
  mkdir -p "$tmp/ia/prompts"; echo prompt > "$tmp/ia/prompts/02.md"
  git -C "$tmp" add package-lock.json ia
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked exempt-only staged files"; exit 1; }
  echo "  ✔ allows exempt-only files (lockfile, ia/) with no active feature"
  git -C "$tmp" restore --staged package-lock.json ia

  echo "session notes" > "$tmp/PROGRESS.md"
  echo "src change" > "$tmp/a.txt"
  git -C "$tmp" add PROGRESS.md a.txt
  if REPO_DIR="$tmp" bash "$0" check >/dev/null 2>&1; then echo "  x allowed a mixed docs+code commit"; exit 1; fi
  echo "  ✔ still blocks when a non-exempt file rides along with exempt docs"
  git -C "$tmp" restore --staged PROGRESS.md a.txt

  mkdir -p "$tmp/specs"
  printf 'Status: done\nStory: HU-01\n' > "$tmp/specs/HU-01.md"
  git -C "$tmp" add specs/HU-01.md
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked a spec-closeout commit"; exit 1; }
  echo "  ✔ allows a specs/*.md commit whose staged content is Status: done"
  git -C "$tmp" restore --staged specs/HU-01.md

  printf 'Status: draft\nStory: HU-02\n' > "$tmp/specs/HU-02.md"
  git -C "$tmp" add specs/HU-02.md
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked a draft-spec commit"; exit 1; }
  echo "  ✔ allows a specs/*.md commit whose staged content is Status: draft"
  git -C "$tmp" commit -qm draft
  git -C "$tmp" rm -q specs/HU-02.md
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked deleting a draft spec"; exit 1; }
  echo "  ✔ allows deleting a draft spec"
  git -C "$tmp" reset -q --hard

  printf 'Status: in-progress\nStory: HU-01\n' > "$tmp/specs/HU-01.md"
  git -C "$tmp" add specs/HU-01.md
  if REPO_DIR="$tmp" bash "$0" check >/dev/null 2>&1; then echo "  x allowed an in-progress spec change"; exit 1; fi
  echo "  ✔ still blocks a specs/*.md change whose Status is accepted/in-progress"

  echo "registration-guard self-test: OK"
}

case "${1:-check}" in
  check) check ;;
  --self-test) self_test ;;
  *) echo "usage: $0 [check|--self-test]" >&2; exit 2 ;;
esac
