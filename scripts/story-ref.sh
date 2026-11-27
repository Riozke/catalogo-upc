#!/usr/bin/env bash
# Link commits to cards: derive the card key (e.g. HU-BE-01) from the current branch
# and ensure the commit message carries it ("Refs: KEY" trailer).
# Invoked by .husky/prepare-commit-msg (no-op when the branch has no key).
# Usage:
#   scripts/story-ref.sh apply <commit-msg-file>
#   scripts/story-ref.sh key <branch-name>
#   scripts/story-ref.sh --self-test
set -euo pipefail

KEY_RE='[A-Z]+(-[A-Z]+)?-[A-Z]?[0-9]+'

key_from_branch() { printf '%s' "${1:-}" | grep -oE "$KEY_RE" | head -1 || true; }

apply() {
  local file="$1"
  local branch="${TEST_BRANCH:-$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '')}"
  local key; key="$(key_from_branch "$branch")"
  [ -n "$key" ] || exit 0
  grep -qE "\b$key\b" "$file" && exit 0
  grep -qvE '^\s*(#|$)' "$file" || exit 0
  printf '\nRefs: %s\n' "$key" >> "$file"
}

case "${1:-}" in
  apply) [ $# -ge 2 ] || { echo "usage: $0 apply <file>" >&2; exit 2; }; apply "$2" ;;
  key)   key_from_branch "${2:-}" ;;
  --self-test)
    echo "story-ref self-test:"
    [ "$(key_from_branch feature/HU-BE-01-initial-load)" = "HU-BE-01" ] || { echo "  x extract failed"; exit 1; }
    [ "$(key_from_branch feature/HU-FE-02-product-form)" = "HU-FE-02" ] || { echo "  x extract failed"; exit 1; }
    [ "$(key_from_branch feature/HU-BE-E2-health)" = "HU-BE-E2" ] || { echo "  x extract failed"; exit 1; }
    [ "$(key_from_branch fix/TD-7-bug)" = "TD-7" ] || { echo "  x extract failed"; exit 1; }
    [ -z "$(key_from_branch chore/agent-harness)" ] || { echo "  x false positive"; exit 1; }
    echo "  ✔ extracts the key from a branch (empty when none)"
    tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
    printf 'feat(x): a thing\n' > "$tmp/m1"
    TEST_BRANCH=feature/HU-BE-03-auth bash "$0" apply "$tmp/m1"
    grep -qx 'Refs: HU-BE-03' "$tmp/m1" || { echo "  x did not append Refs"; exit 1; }
    echo "  ✔ appends 'Refs: <KEY>' when missing"
    before="$(cat "$tmp/m1")"; TEST_BRANCH=feature/HU-BE-03-auth bash "$0" apply "$tmp/m1"
    [ "$(cat "$tmp/m1")" = "$before" ] || { echo "  x duplicated the ref"; exit 1; }
    echo "  ✔ no duplicate when the key is already present"
    printf 'chore: tooling\n' > "$tmp/m2"; TEST_BRANCH=chore/no-key bash "$0" apply "$tmp/m2"
    grep -q Refs "$tmp/m2" && { echo "  x added ref on a keyless branch"; exit 1; } || true
    echo "  ✔ no-op when the branch has no key"
    echo "story-ref self-test: OK" ;;
  *) echo "usage: $0 apply <file> | key <branch> | --self-test" >&2; exit 2 ;;
esac
