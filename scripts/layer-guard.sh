#!/usr/bin/env bash
# Keeps commits small and single-layer: a commit may change files under api/
# (backend) OR under web/ (frontend), never both. Root files (docs, specs,
# harness, lockfile) may ride along with either layer.
# Invoked by .husky/pre-commit. No network needed.
# Usage:
#   scripts/layer-guard.sh check        run the guard (default)
#   scripts/layer-guard.sh --self-test
set -euo pipefail
cd "${REPO_DIR:-"$(dirname "$0")/.."}"

check() {
  git rev-parse -q --verify MERGE_HEAD >/dev/null 2>&1 && { echo "layer-guard: merge commit, skipping"; return 0; }
  staged="$(git diff --cached --name-only)"
  [ -z "$staged" ] && return 0
  if echo "$staged" | grep -q '^api/' && echo "$staged" | grep -q '^web/'; then
    cat >&2 <<'EOF'
x layer-guard: this commit stages files under both api/ and web/.
  Split it: commit the backend task (api/) first, then the frontend task
  (web/) that consumes its contract (docs/spec-driven.md → "Layers").
EOF
    return 1
  fi
  return 0
}

self_test() {
  echo "layer-guard self-test:"
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  git -C "$tmp" init -q -b main
  mkdir -p "$tmp/api" "$tmp/web"
  echo a > "$tmp/api/a.ts"; echo w > "$tmp/web/w.tsx"; echo r > "$tmp/README.md"
  git -C "$tmp" add api/a.ts web/w.tsx
  if REPO_DIR="$tmp" bash "$0" check >/dev/null 2>&1; then echo "  x allowed api/ + web/ in one commit"; exit 1; fi
  echo "  ✔ blocks a commit that mixes api/ and web/"
  git -C "$tmp" rm -q --cached web/w.tsx
  git -C "$tmp" add README.md
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked api/ + root files"; exit 1; }
  echo "  ✔ allows api/ with root files"
  git -C "$tmp" rm -q --cached api/a.ts
  git -C "$tmp" add web/w.tsx
  REPO_DIR="$tmp" bash "$0" check >/dev/null || { echo "  x blocked web/ + root files"; exit 1; }
  echo "  ✔ allows web/ with root files"
  echo "layer-guard self-test: OK"
}

case "${1:-check}" in
  check) check ;;
  --self-test) self_test ;;
  *) echo "usage: $0 [check|--self-test]" >&2; exit 2 ;;
esac
