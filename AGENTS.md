# Agent Instructions

## Project Context

- This repository is a Bun + TypeScript project for OpenAPI/JSON Schema SDK generation.
- Runtime code targets Bun and Node through the `specemit` CLI (`packages/cli`). `apps/docs` is a static Next.js export of the landing page only, with no API routes or server code.
- The SDK generator lives mostly under `openapi-sdk/`, with Handlebars templates in `openapi-sdk/templates/`.
- Generated and experimental outputs may exist under paths such as `packages/sdk-generator/__generated/`; review them intentionally and avoid committing opaque bulk output without naming the source contract and generator path.

## OpenSpec and Planning

- When using OpenSpec planning workflows, do not implement or mutate code as part of planning/review-only commands. Apply-change execution remains a separate responsibility.
- Keep changes traceable to an API contract, OpenAPI fixture, JSON Schema fixture, or feature specification.
- OpenSpec skills are shared by Codex and Claude Code. The real files live in `.agents/skills/openspec-*/` (Codex reads them there); `.claude/skills/openspec-*` are symlinks to them for Claude Code. Regenerate both with `openspec update` (or `openspec init --tools codex,claude`); do not hand-edit generated OpenSpec skills.
- `CLAUDE.md` only imports this file, so keep shared agent instructions here in `AGENTS.md`.

## Stack Rules

- Use Bun as the package manager and runtime. Prefer `bun install`, `bun run dev`, and targeted `bun test` commands.
- The existing `npm test`/`bun run test` script is a placeholder unless updated; prefer targeted `bun test path/to/file.spec.ts` for verification.
- Keep TypeScript strict-compatible. Avoid broad `any`; if an external boundary needs it, keep it local and document why.
- Preserve OpenAPI semantics through parsing, dereferencing, normalization, rendering, and generated TypeScript output.
- For template changes, verify the rendered TypeScript through a fixture-backed test or a reviewed generated-output sample.

## Tooling Rules

- For browser automation, use `agentbrowser` as the Playwright replacement.
- For UI changes, verify with `agentbrowser` before saying the task is done. If credentials are needed, ask the user; do not create workarounds.
- Use `rg`/`rg --files` for repository searches.
- Run `bun run konsistent` after changes that add, remove, or reshape first-party workspaces under `apps/` or `packages/`; keep `konsistent.json` limited to structural patterns already present in the repo.

## Local Services

- `bun run dev` starts workspace dev services through Turbo; `bun run --filter @specemit/docs dev` starts the docs app on port `3001`.
- Clean up every service or background process you start before finishing. If you bind a port, free it before handing back the task.
- Do not leave watch processes running after verification.

## Git and Worktree Safety

- The worktree may contain user changes. Do not revert, overwrite, or reformat unrelated files.
- Keep edits scoped to the requested task and call out unrelated dirty files only when they affect the work.
- Do not run destructive git commands unless the user explicitly asks for them.

## Verification Expectations

- For generator/parser/template behavior, add or update regression coverage when behavior changes.
- Use existing fixture style and keep fixtures minimal and named after the contract behavior they protect.
- For documentation-only changes, tests may be skipped when no executable behavior changed.
- Before completion, report what was verified and mention any verification that could not be run.
