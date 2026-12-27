---
name: openspec-iterator
description: 'Simple OpenSpec iterator. Use only when the user invokes `$openspec-iterator` or explicitly asks to proceed/start/continue/iterate/next on configured OpenSpec work. Do not activate merely because an OpenSpec change is mentioned for review, status, or explanation. Prepare the change when needed, run each phase/task group in a fresh same-directory Codex session using the Luna model at maximum reasoning, chain the next pending unit before exit, and leave changes visible as normal uncommitted Git changes.'
---

# OpenSpec Iterator

Keep this boring and visible. Do not build a coordinator framework.

## Mandatory Fresh Session Settings

Every dispatched unit—including implementation, repair, review, and archive—must
start a new same-directory Codex session using model `luna` with reasoning level
`max`. Never reuse the current session, continue an existing thread, or accept
model or reasoning defaults. If the session launcher cannot explicitly honor
all three requirements, stop and report a blocker instead of dispatching.

Mentioning an OpenSpec change without action intent does not start the iterator.
Handle review, status, validation, and explanation requests in the current
session with the matching read-only workflow.

Use `openspec-propose` when preparing a change. Use `openspec-apply-change`
when implementing tasks.

If the change comes from a Wayfinder map or ticket, read the map's low-resolution
body and the current ticket, then resolve every skill reference named in its
Notes. Explicitly invoke those skills in every fresh session that needs them.
Wayfinder supplies context and skill references; it does not change this
iterator's one-unit or chaining boundary.

When other OpenSpec skills conflict with this iterator, this iterator's unit
and workspace boundary wins. Use `openspec-apply-change` for status, context,
and task mechanics, but do not let one Codex session implement more than one
phase/task group.

## Pick The Change

1. If the user gives an active change name, use it.
2. If exactly one active OpenSpec change exists, use it.
3. If the user names a change that does not exist or clearly describes new work,
   prepare it with `openspec-propose`.
4. If no active change exists and a generic `next` or `continue` request does not
   identify new work, ask what change to prepare.
5. If multiple active changes exist, ask for the change name.

Use `openspec list --json` when selection is not already clear from the user's
request. Do not ask for routine confirmation when the change is unambiguous.

## Make Work Visible

1. Before creating or switching branches, inspect `git status` and stop if the
   main workspace has unrelated dirty files.
2. Create or switch the main workspace to `fix/<change>`.
3. Keep this branch checked out in the user's main repo so editor Git Changes
   shows progress.
4. Every OpenSpec phase/task group must start in a fresh Codex session using
   model `luna` with reasoning level `max`, and that session must use this same
   directory/normal workspace.
5. Do not use worktrees, alternate checkouts, hidden branches, or merge-back
   flows.
6. After dispatching a fresh session, perform one bounded wait or snapshot to
   confirm it started or surface an approval/user-input request. Do not repeatedly
   poll it or continue its assigned work locally.
7. Leave edits as normal uncommitted Git changes unless the user explicitly asks
   for staging, commits, pushes, or PRs.

## Active Change Notes

Run `openspec status --change "<change>" --json` with any selected store flag and
use its returned `changeRoot`. Create these files there if missing:

```text
PROGRESS.md
DECISIONS.md
BLOCKERS.md
```

Use them simply:

- `PROGRESS.md`: role and exact unit/task ids, session/thread id, branch and
  working directory, diff base, files changed, commands and exit results,
  concise failure output, remaining tasks, and next step.
- `DECISIONS.md`: decisions made without asking the user and why.
- `BLOCKERS.md`: only real blockers that need user/external action.

Before selecting, reviewing, or dispatching a unit, read the current
`PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md` for the change. Re-run
`openspec status --change "<change>" --json` and, for implementation or repair,
`openspec instructions apply --change "<change>" --json`. Use the returned
task artifact, `planningHome`, `changeRoot`, `actionContext`, `contextFiles`,
dynamic instruction, `context`, and `operationGuidance`; do not assume a schema
or artifact filename.

## Coordinator vs Worker

First classify the current session:

- **Coordinator:** the user asked this session to proceed, continue, iterate, or
  run the OpenSpec iterator. The coordinator selects or reviews one unit,
  dispatches the next fresh same-directory Codex session, and stops.
- **Worker:** this session was created with one explicit phase/task group scope.
  A worker implements only that assigned unit, updates tasks/notes/checks, then
  dispatches the next pending unit in a fresh same-directory Codex session before
  exiting when pending work exists and no real blocker remains.
- **Finish session:** this session was created for final review, repair, or
  archive. It performs only that assigned finish unit and follows `Finish`.

Do not put "then stop" or "do not start the next group" in worker prompts unless
chaining is intentionally disabled for that run.

## Dispatch Contract

Every fresh-session prompt must include:

- confirmation that the session is new, uses model `luna`, and uses reasoning
  level `max`;
- explicit `$openspec-iterator` and phase skill references: use
  `$openspec-apply-change` for implementation/repair, the matching review skill
  such as `$review` for final review, and `$openspec-archive-change` for archive;
- every applicable skill reference from the upstream Wayfinder Notes or current
  OpenSpec instruction, with missing required skills surfaced instead of silently
  skipped;
- the exact change, schema, store flags, branch, working directory, `changeRoot`,
  role, bounded unit, and task ids;
- the current task state, changed files and diff base, commands with exit results,
  concise failure output, decisions, blockers, and exact next step;
- the resolved `contextFiles` paths and a requirement to re-run status and the
  phase instructions so the fresh session reads current data from disk.

Do not paste `context` or `operationGuidance` into artifacts. Keep them as
prompt-level inputs and preserve CLI-controlled state and instructions when they
conflict with advisory guidance.

## Work Loop

1. Run the OpenSpec status and apply-instructions JSON commands. Read every path
   returned in `contextFiles`, apply the required `context`, consider every
   `operationGuidance` entry, and invoke any skill delegated by the instruction.
2. Treat each numbered phase or bounded task group as one unit of work.
3. A worker implements only its assigned unit and verifies it.
4. After the attempt, the current session marks only verified completed
   checkboxes in the returned task artifact, records the exact check results in
   `PROGRESS.md`, updates `DECISIONS.md` and `BLOCKERS.md`, then re-reads those
   files and re-runs the status and phase instructions.
5. If pending tasks remain and there is no real blocker, the current session
   prepares the exact next required unit. A failed required check makes the next
   unit a bounded repair and recheck; it never ends the chain by itself. Otherwise
   the next unit may be a review/fix pass or the next phase/task group, based on
   the current notes and CLI state.
6. The current session starts a fresh same-directory Codex session with that
   scope, model `luna`, and reasoning level `max` before exiting. In Codex
   desktop, use a same-project local thread rather than a worktree. Perform one
   bounded wait or snapshot to confirm it started or surface an approval/user-
   input request, then exit. Do not repeatedly poll, continue locally, or use
   alternate checkouts, hidden branches, or merge-back flows.
7. The new session must leave edits as normal uncommitted changes in this
   checkout.
8. Mark only verified completed checkboxes in the returned task artifact.
9. Update `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
10. Continue by starting the next fresh same-directory session using model
    `luna` and reasoning level `max` before exit, only after the previous unit's
    local diff and checks are accounted for.

If `.codex/agents/README.md` exists, prefer the project-local subagent that
clearly matches the next unit. Read `AGENTS.md`, the roster, and only the
   matching `.codex/agents/<name>.toml`. Otherwise dispatch a fresh
   same-directory Codex session using model `luna` and reasoning level `max`,
   with the smallest explicit phase/task-group scope.

Any delegated help must still be a fresh same-directory Codex session using
model `luna` and reasoning level `max`, with a small explicit phase/task-group
scope. Do not ask for alternate
checkouts, concurrent task groups, hidden branches, merge-back flows, returned
commits, or broad multi-role work.

## Finish

1. After the last implementation unit, dispatch a fresh final-review session
   using model `luna` and reasoning level `max`, then exit after the bounded
   dispatch check.
2. The final-review session reviews the complete `fix/<change>` diff read-only
   for correctness, security, regressions, and missing verification, then records
   verified findings. The reviewer does not edit implementation files.
3. If must-fix findings exist, the reviewer dispatches a fresh repair session
   using model `luna` and reasoning level `max`, then exits. The repair session
   fixes only those findings, reruns the affected checks, updates the change
   notes, then dispatches another fresh final-review session with the same
   settings before exiting.
4. When a fresh final review has no must-fix findings, that reviewer runs
   `openspec validate <change> --strict` with the selected store flag and confirms
   every task is complete. A failed validation dispatches a bounded repair
   session; a passing validation dispatches a fresh archive session using model
   `luna` and reasoning level `max`. The reviewer then exits.
5. The archive session uses `openspec-archive-change` and follows its inline
   spec-sync and verification rules.
6. Leave the finished work visible in `git status` as uncommitted changes and
   report the final checks.

Do not commit, push, or open a PR unless the user explicitly asks.

## Stop Only For Real Blocks

Stop only for:

- ambiguous active change selection;
- unrelated dirty files in the main workspace before branch switching;
- missing credentials or permissions;
- a session launcher that cannot create a fresh same-directory session with
  model `luna` and reasoning level `max`;
- contradictory product requirements;
- unsafe/destructive choices;
- repeated failed repair attempts.

For ordinary implementation choices, choose the safest spec-consistent default,
record it in `DECISIONS.md`, and continue.
