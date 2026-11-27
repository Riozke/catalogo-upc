#!/usr/bin/env bash
# Ensure the branch for a user story exists and is checked out.
# Branch names always contain the story key (e.g. HU-01) so history links the work.
# Usage:
#   scripts/spec-branch.sh <KEY> [slug] [type]   ensure <type>/<KEY>-<slug>
#   scripts/spec-branch.sh --self-test
# Base branch: main (override with BASE_BRANCH). Idempotent; refuses to
# switch away from a dirty working tree. Used by `make branch` and `make spec-new`.
set -euo pipefail
cd "${REPO_DIR:-"$(dirname "$0")/.."}"

# Card keys: one card per layer of an assessment story — HU-BE-01 (backend)
# and HU-FE-01 (frontend), HU-BE-E1 / HU-FE-E1 for extras — plus TD-n for
# emergent tech debt and TEST-n for harness smoke tests.
KEY_RE='^[A-Z]+(-[A-Z]+)?-[A-Z]?[0-9]+$'

require_clean() {
  if [ -n "$(git status --porcelain)" ]; then
    echo "x working tree not clean — commit or stash before switching branches"; exit 1
  fi
}

ensure_branch() {
  local key="$1" slug="${2:-}" type="${3:-feature}" base="${BASE_BRANCH:-main}"
  [[ "$key" =~ $KEY_RE ]] || { echo "x invalid story key: '$key' (expected e.g. HU-BE-01, HU-FE-01, HU-BE-E1, TD-1)"; exit 2; }

  local current; current="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '')"
  if [[ "$current" == *"$key"* ]]; then
    echo "· already on '$current' (contains $key) — no branch created"; return 0
  fi

  local name="$type/$key"
  if [ -n "$slug" ]; then
    slug="$(printf '%s' "$slug" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//')"
    [ -n "$slug" ] && name="$type/$key-$slug"
  fi

  if git show-ref --verify --quiet "refs/heads/$name"; then
    require_clean; git switch "$name"; echo "· switched to existing '$name'"; return 0
  fi
  require_clean
  git show-ref --verify --quiet "refs/heads/$base" \
    || { echo "x base branch '$base' not found (set BASE_BRANCH)"; exit 1; }
  git switch -c "$name" "$base"
  echo "+ created '$name' from '$base'"
}

if [ "${1:-}" = "--self-test" ]; then
  echo "spec-branch self-test:"
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  git -C "$tmp" init -q -b main
  git -C "$tmp" -c user.email=t@t -c user.name=t commit --allow-empty -qm init
  if REPO_DIR="$tmp" bash "$0" not-a-key >/dev/null 2>&1; then echo "  x accepted invalid key"; exit 1; fi
  echo "  ✔ refuses an invalid key"
  REPO_DIR="$tmp" bash "$0" HU-BE-01 "Initial Load!" >/dev/null
  b="$(git -C "$tmp" rev-parse --abbrev-ref HEAD)"
  [ "$b" = "feature/HU-BE-01-initial-load" ] || { echo "  x got '$b'"; exit 1; }
  echo "  ✔ creates 'feature/HU-BE-01-initial-load' (slugified) from main"
  REPO_DIR="$tmp" bash "$0" HU-BE-01 >/dev/null
  [ "$(git -C "$tmp" rev-parse --abbrev-ref HEAD)" = "feature/HU-BE-01-initial-load" ] || { echo "  x not idempotent"; exit 1; }
  echo "  ✔ idempotent when already on a branch containing the key"
  git -C "$tmp" switch -q main
  REPO_DIR="$tmp" bash "$0" HU-FE-E3 selector >/dev/null
  [ "$(git -C "$tmp" rev-parse --abbrev-ref HEAD)" = "feature/HU-FE-E3-selector" ] || { echo "  x extra-card key failed"; exit 1; }
  echo "  ✔ accepts frontend and extra-card keys (HU-FE-E3)"
  git -C "$tmp" switch -q main
  REPO_DIR="$tmp" bash "$0" TD-1 >/dev/null
  [ "$(git -C "$tmp" rev-parse --abbrev-ref HEAD)" = "feature/TD-1" ] || { echo "  x TD key failed"; exit 1; }
  echo "  ✔ accepts tech-debt keys (TD-1)"
  git -C "$tmp" switch -q main; echo dirty > "$tmp/x.txt"
  if REPO_DIR="$tmp" bash "$0" HU-FE-02 >/dev/null 2>&1; then echo "  x switched with a dirty tree"; exit 1; fi
  echo "  ✔ refuses to switch away from a dirty tree"
  echo "spec-branch self-test: OK"
  exit 0
fi

if [ $# -lt 1 ]; then echo "usage: $0 <KEY> [slug] [type] | --self-test" >&2; exit 2; fi
ensure_branch "$@"
