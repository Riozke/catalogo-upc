# Session Exit Checklist

> Clean state is a necessary condition to consider a session done.
> Missing a single condition = the session is NOT done.

- [ ] Build passes (`make build`).
- [ ] All checks pass, including pre-existing ones (`make check`).
- [ ] Progress recorded: `PROGRESS.md`, `feature_list.json` (states +
      evidence), `DECISIONS.md` (new decisions + rationale).
- [ ] `JOURNAL.md` entry appended for the executed story (and `passing`
      features archived there if `feature_list.json` exceeds ~15 entries).
- [ ] AI usage logged in `ia/` for this session (`docs/ai-usage.md`).
- [ ] Living docs updated **in the same commit** if the change touched them:
      `docs/integrations.md`, `docs/business-rules.md`.
- [ ] README updated if setup, commands, env vars, or credentials changed.
- [ ] Work committed on the correct branch per `docs/git-workflow.md`, and
      pushed to the public remote.
- [ ] No stale artifacts: no debug logs, no `*.bak`, no commented-out code,
      no secrets, no leftover containers (`docker ps`).
- [ ] Startup path works without manual intervention
      (`make setup && make check` from a clean clone would pass).

## If you CANNOT leave a clean state

Do not declare the session done. Record in `PROGRESS.md` exactly what was
left inconsistent and why, so the next session does not lose time diagnosing.
