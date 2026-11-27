#!/usr/bin/env bash
# The spec→tasks gate of the spec-driven flow (docs/spec-driven.md).
# Inserts an ACCEPTED spec's task breakdown into feature_list.json and flips
# the spec to in-progress. Refuses anything else — this is the human gate.
# Usage:
#   scripts/spec-intake.sh specs/<KEY>.md
#   scripts/spec-intake.sh --self-test
# Env overrides (used by the self-test): FEATURE_LIST, JOURNAL.
set -euo pipefail
cd "$(dirname "$0")/.."

intake_one() {
  local spec="$1"
  local base; base="$(basename "$spec")"
  if [[ "$base" == _* ]]; then echo "x refusing underscore file (template/example): $spec"; return 1; fi
  bash scripts/spec-validate.sh "$spec" >/dev/null || { echo "x spec does not validate: $spec"; return 1; }
  SPEC="$spec" FEATURE_LIST="${FEATURE_LIST:-feature_list.json}" JOURNAL="${JOURNAL:-JOURNAL.md}" node <<'NODE'
const fs = require('fs');
const specFile = process.env.SPEC, flFile = process.env.FEATURE_LIST, jFile = process.env.JOURNAL;
let src = fs.readFileSync(specFile, 'utf8');

const status = (src.match(/^Status:\s*(\S+)/m) || [])[1];
if (status !== 'accepted') {
  console.error(`x gate closed: spec status is "${status}", intake requires "accepted" (only the human flips it)`);
  process.exit(1);
}
const tasks = JSON.parse(src.match(/```json tasks\n([\s\S]*?)```/)[1]);

const fl = JSON.parse(fs.readFileSync(flFile, 'utf8'));
const journal = fs.existsSync(jFile) ? fs.readFileSync(jFile, 'utf8') : '';
const live = new Set(fl.features.map((f) => f.id));

for (const t of tasks) {
  if (live.has(t.id) || journal.includes(`— ${t.id}`) || journal.includes(`${t.id} —`)) {
    console.error(`x id collision: ${t.id} already exists in feature_list.json or JOURNAL.md — renumber the spec's tasks`);
    process.exit(1);
  }
}
for (const t of tasks) {
  fl.features.push({ id: t.id, story: t.story, layer: t.layer, behavior: t.behavior,
    verification: t.verification, state: 'not_started',
    depends_on: t.depends_on, evidence: null });
  console.log(`  + ${t.id} (${t.story}, ${t.layer}) → feature_list.json`);
}
fl.updated_at = new Date().toISOString().slice(0, 10);
fs.writeFileSync(flFile, JSON.stringify(fl, null, 2) + '\n');
fs.writeFileSync(specFile, src.replace(/^Status:\s*accepted$/m, 'Status: in-progress'));
console.log(`✔ intake done: ${tasks.length} task(s) added; ${specFile} → in-progress`);
NODE
}

if [ "${1:-}" = "--self-test" ]; then
  echo "spec-intake self-test:"
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  sed 's/^# SPEC PROJ-BE-101/# SPEC TEST-BE-1/' specs/_example.md > "$tmp/TEST-1.md"
  cp feature_list.json "$tmp/fl.json"; touch "$tmp/journal.md"
  before="$(node -e 'console.log(require(process.argv[1]).features.length)' "$tmp/fl.json")"
  perl -0pe 's/^Status: accepted$/Status: draft/m' "$tmp/TEST-1.md" > "$tmp/DRAFT-1.md"
  if FEATURE_LIST="$tmp/fl.json" JOURNAL="$tmp/journal.md" intake_one "$tmp/DRAFT-1.md" >/dev/null 2>&1; then
    echo "  x FAILED: draft spec passed the gate"; exit 1
  fi; echo "  ✔ gate refuses a non-accepted spec"
  FEATURE_LIST="$tmp/fl.json" JOURNAL="$tmp/journal.md" intake_one "$tmp/TEST-1.md" >/dev/null
  after="$(node -e 'console.log(require(process.argv[1]).features.length)' "$tmp/fl.json")"
  grep -q '^Status: in-progress$' "$tmp/TEST-1.md" || { echo "  x FAILED: status not flipped"; exit 1; }
  [ "$after" -eq "$((before + 2))" ] || { echo "  x FAILED: expected +2 features, got $before -> $after"; exit 1; }
  echo "  ✔ accepted spec: +2 tasks inserted, status → in-progress"
  if FEATURE_LIST="$tmp/fl.json" JOURNAL="$tmp/journal.md" intake_one "$tmp/TEST-1.md" >/dev/null 2>&1; then
    echo "  x FAILED: double intake allowed"; exit 1
  fi; echo "  ✔ double intake refused"
  echo "spec-intake self-test: OK"
  exit 0
fi

if [ $# -lt 1 ]; then echo "usage: $0 specs/<KEY>.md | --self-test" >&2; exit 2; fi
intake_one "$1"
