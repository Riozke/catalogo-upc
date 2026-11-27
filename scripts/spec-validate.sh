#!/usr/bin/env bash
# Validates spec files for the spec-driven flow (docs/spec-driven.md).
# Usage:
#   scripts/spec-validate.sh <file>      validate one spec (exit 0 = valid)
#   scripts/spec-validate.sh --all       golden example + every non-underscore spec
#   scripts/spec-validate.sh --self-test accepts the example, rejects crafted bad specs
set -euo pipefail
cd "$(dirname "$0")/.."

validate_one() {
  FILE="$1" node <<'NODE'
const fs = require('fs');
const file = process.env.FILE;
let src;
try { src = fs.readFileSync(file, 'utf8'); }
catch { console.error(`  x cannot read ${file}`); process.exit(2); }
const body = src.replace(/<!--[\s\S]*?-->/g, '');
const errs = [];

for (const h of ['## Card (raw)', '## Restated goal', '## Scope',
                 '## Open questions', '## Acceptance criteria',
                 '## Technical plan', '## API contract', '## Task breakdown'])
  if (!body.includes(h)) errs.push(`missing section: ${h}`);
if (!/^#\s+SPEC\s+\S/m.test(body)) errs.push('missing "# SPEC <KEY> — <title>" heading');

const st = body.match(/^Status:\s*(\S+)/m);
const status = st ? st[1] : null;
const machine = ['draft', 'accepted', 'in-progress', 'done'];
if (!status || !machine.includes(status)) errs.push(`Status missing or invalid (got: ${status}; machine: ${machine.join('→')})`);
if (!/^Story:\s*\S+/m.test(body)) errs.push('missing "Story: <KEY>" line');

const placeholders = (body.match(/<[^>\n]+>/g) || []);
if (placeholders.length) errs.push(`unfilled placeholder(s): ${[...new Set(placeholders)].slice(0, 5).join(', ')}`);

const oqMatch = body.match(/## Open questions([\s\S]*?)\n## /);
const oq = oqMatch ? oqMatch[1] : '';
const noneSentinel = /None\s+—\s+requirements were clear\./i.test(oq);
const qs = (oq.match(/\*\*Q-\d+\*\*/g) || []).length;
if (!noneSentinel && qs === 0) errs.push('Open questions: neither the "None — requirements were clear." sentinel nor any **Q-n** entry');
if (qs > 0) {
  for (const [re, label] of [[/\*\*Proposed:\*\*/g, 'Proposed'], [/\*\*Answer:\*\*/g, 'Answer']]) {
    const hits = (oq.match(re) || []).length;
    if (hits < qs) errs.push(`open questions: ${hits}/${qs} have "${label}"`);
  }
  const pending = (oq.match(/\*\*Answer:\*\*\s*_pending_/g) || []).length;
  if (status && status !== 'draft' && pending > 0)
    errs.push(`status "${status}" but ${pending} Answer(s) still _pending_ — only the human answers and accepts`);
}

const tm = body.match(/```json tasks\n([\s\S]*?)```/);
if (!tm) errs.push('missing ```json tasks fenced block');
else {
  try {
    const tasks = JSON.parse(tm[1]);
    if (!Array.isArray(tasks) || tasks.length === 0) errs.push('tasks block must be a non-empty array');
    else for (const t of tasks) {
      for (const k of ['id', 'story', 'behavior', 'verification'])
        if (!t[k] || typeof t[k] !== 'string' || t[k].startsWith('<')) errs.push(`task ${t.id || '?'}: missing/unfilled "${k}"`);
      if (!Array.isArray(t.depends_on)) errs.push(`task ${t.id || '?'}: depends_on must be an array`);
      if (!['api', 'web', 'repo'].includes(t.layer)) errs.push(`task ${t.id || '?'}: layer must be "api", "web", or "repo" (got: ${t.layer})`);
    }
    // Frontend consumes the backend contract: when a spec has api tasks,
    // every web task must depend on at least one of them.
    const apiIds = new Set(tasks.filter((t) => t.layer === 'api').map((t) => t.id));
    if (apiIds.size > 0)
      for (const t of tasks.filter((x) => x.layer === 'web'))
        if (!Array.isArray(t.depends_on) || !t.depends_on.some((d) => apiIds.has(d)))
          errs.push(`task ${t.id}: web task must depend on an api task of this spec (it implements the API contract)`);
  } catch (e) { errs.push(`tasks block is not valid JSON: ${e.message}`); }
}

if (errs.length) {
  console.error(`  x ${file}`);
  for (const e of errs) console.error(`      - ${e}`);
  process.exit(1);
}
console.log(`  ✔ ${file} (status ${status}, ${qs} question(s))`);
NODE
}

case "${1:-}" in
  --all)
    validate_one specs/_example.md
    shopt -s nullglob
    for f in specs/*.md; do
      base="$(basename "$f")"
      [[ "$base" == _* ]] && continue
      validate_one "$f"
    done
    ;;
  --self-test)
    echo "spec-validate self-test:"
    validate_one specs/_example.md >/dev/null || { echo "  x FAILED: example rejected"; exit 1; }
    tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
    ex="specs/_example.md"
    perl -0pe 's/^Status: accepted$/Status: shipping/m' "$ex" > "$tmp/bad-status.md"
    perl -0pe 's/\*\*Answer:\*\* best-effort per item, as proposed\./**Answer:** _pending_/' "$ex" > "$tmp/pending-accepted.md"
    perl -0pe 's/```json tasks/```json tasks\nBROKEN/' "$ex" > "$tmp/broken-tasks.md"
    { cat "$ex"; printf '\n<LEFTOVER>\n'; } > "$tmp/placeholder.md"
    perl -0pe 's/"layer": "api"/"layer": "backend"/' "$ex" > "$tmp/bad-layer.md"
    perl -0pe 's/"depends_on": \["F9990"\]/"depends_on": []/' "$ex" > "$tmp/web-without-api.md"
    perl -0pe 's/^## API contract$/## Contract notes/m' "$ex" > "$tmp/no-contract.md"
    fails=0
    for f in bad-status pending-accepted broken-tasks placeholder bad-layer web-without-api no-contract; do
      if validate_one "$tmp/$f.md" >/dev/null 2>&1; then echo "  x FAILED: bad spec '$f' accepted"; fails=1
      else echo "  ✔ correctly rejected: $f"; fi
    done
    [ "$fails" -eq 0 ] && echo "  ✔ correctly accepted: example" && echo "spec-validate self-test: OK" || exit 1
    ;;
  '') echo "usage: $0 <file> | --all | --self-test" >&2; exit 2 ;;
  *) validate_one "$1" ;;
esac
