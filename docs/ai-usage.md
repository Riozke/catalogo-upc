# AI Usage Log (`ia/`)

> The assessment requires an `ia/` folder at the repo root documenting how AI
> was used. It is worth 15% of the grade. Keep it current every session —
> reconstructing it at the end loses the detail that makes it valuable.

## Layout

```
ia/
  README.md      # summary: tools, how they were used, decision log table
  prompts/       # prompts used, verbatim (NN-topic.md)
  planes/        # plans / designs generated (NN-topic.md); specs/ are linked, not copied
```

The folder names come from the PDF and stay as they are.

## What to record each session

1. **Prompts** — the human's prompts verbatim in `ia/prompts/NN-topic.md`
   (exempt from the English-only rule, since they are verbatim).
2. **Plans** — any plan the agent produced, or a link to the spec that holds
   it, in `ia/planes/NN-topic.md`.
3. **Decision log** — one row per significant AI output in the
   `ia/README.md` table: what was generated, and whether it was **accepted,
   modified, or discarded — and why**. Discarded output matters as much as
   accepted output: it shows judgment.
4. **Tools** — keep the tools list in `ia/README.md` accurate.

## Rules

- Never paste secrets, tokens, or personal data into `ia/` (the doctor scans
  it for token patterns).
- `ia/` changes are exempt from the registration guard, so the log can be
  committed at session exit without an active feature.
