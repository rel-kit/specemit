# Progress

## Full-document corrective alignment

- Replaced semantic field saves with complete Markdown/MDX artifact saves, exact materialized-document reopen, SDK/User document metadata, and content-addressed local/R2 objects whose revision manifests contain references only.
- Reused Tiptap with its official table extension for one full-document editor and `node-diff3` for exact-path replacement reconciliation; `@pierre/diffs` continues to own split/unified rendering and conflict annotations.
- Matched the referenced borderless Notion canvas with cursor-adjacent block insertion, Tiptap's maintained selection BubbleMenu, and shared Save/Cancel controls above and below the document; desktop/mobile browser checks confirmed both action rows, contextual menus, contained tables, and no Tiptap product badge.
- Added Tiptap's maintained React drag handle with Notion-style add/options controls on every hovered block; exact-block transforms, insertion, drag reorder, keyboard access, and touch/mobile containment were verified in the browser.
- Verified 119 focused tests (1 credential-gated R2 staging skip), docs and SDK-generator typechecks, production build, React Doctor, strict OpenSpec validation, and desktop/mobile browser save/reload plus Apply/Discard review flows. Real R2 staging remains unavailable without credentials.

- Role: worker
- Session/task: delegated same-directory worker `01a01c91-09c1-76b2-9164-d47388b8bbb2`; task `3.6`
- Selected unit: task `3.6` (store and resume one pending merge key)
- Branch: `fix/add-editable-generated-docs`
- Working directory: `<repo>`
- Diff base: `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`)
- Files changed for this unit:
  - `apps/docs/server/api/project-orchestration.ts`
  - `apps/docs/server/api/project-orchestration.spec.ts`
  - `openspec/changes/add-editable-generated-docs/tasks.md`
  - `openspec/changes/add-editable-generated-docs/PROGRESS.md`
  - `openspec/changes/add-editable-generated-docs/DECISIONS.md`
  - `openspec/changes/add-editable-generated-docs/BLOCKERS.md`
- Existing task 1.1–3.5 files and iterator notes were preserved.
- Task 3.6 extends the existing orchestration boundary only; cleanup, persistence contract expansion, R2 smoke, API, and UI remain later tasks.
- Historical prior-unit commands and results:
  - `git status --short --branch` — exit 0; expected branch and prior task changes present.
  - `openspec status --change "add-editable-generated-docs" --json` — exit 0; schema `spec-driven`, planning complete, 6/79 tasks complete before this unit.
  - `openspec instructions apply --change "add-editable-generated-docs" --json` — exit 0; task 1.7 was the next pending task and all four context artifacts were read completely.
  - `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts` — exit 0; 3 passed, 22 assertions, including both routed entry points.
  - `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
  - `bunx prettier --check --single-quote --no-semi packages/sdk-generator/src/generator/generate/docs.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts` — exit 0; the unchanged legacy preview/app files retain their repository-local formatting.
  - `git diff --check` — exit 0.
  - `bun run --filter @specemit/docs typecheck` — exit 2 from pre-existing missing modules (`@orpc/server`, `@supabase/supabase-js`, `json-schema-to-typescript`, `json-schema-to-zod`); no error implicated the changed call site.
  - `bun test packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/parity/parity.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 1 because legacy artifact-content expectations still compare against the pre-materializer output; exact no-override byte parity is task 1.8 and those fixtures remain unchanged in this unit.
  - `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 10 passed, 63 assertions.
  - `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 1; 10 passed and the expected `docs-baseline` parity test failed because task 1.6 materialization output still differs from the pre-materializer baseline owned by task 1.8.
  - `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
  - `bunx prettier --check --single-quote --no-semi packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts` — exit 0.
  - `git diff --check` — exit 0.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts` — exit 0; 8 passed, 51 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts` — exit 0; 15 passed, 442 assertions.
- `bun test packages/sdk-generator/test/parity/docs-baseline.spec.ts` — exit 0; representative OpenAPI 3.0 and 3.1 artifact paths/content hashes and preview semantics match the task 1.1 baseline manifest.
- `bun test packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 2 passed, 12 assertions.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bunx prettier --check --single-quote --no-semi packages/sdk-generator/src/generator/generate/docs/model.ts packages/sdk-generator/src/generator/generate/docs/materialize.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts` — exit 0.
- `git diff --check` — exit 0.
- Implementation: retained the semantic documentation nodes while carrying the exact existing no-override generated artifact inputs, preview pages/navigation, and source-operation index through the model. The materializer returns that compatibility payload for model-built no-override documents, preserving all legacy overview/reference content, paths, bytes, and preview page semantics; its previous structured fallback remains available for model literals without generated output.
- Initial failure: `bun test packages/sdk-generator/test/parity/docs-baseline.spec.ts` — exit 1 before the fix because the reduced materializer changed artifact bytes and preview page semantics.
- Docs app typecheck remains unavailable due pre-existing missing `@orpc/server`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules; no docs-app typecheck was required for this generator-only unit.
- No task 1.8 blocker exists.
- Remaining tasks: `2.1` through `10.7` (`71` tasks).
- Post-task refresh: re-read `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`; reran `openspec status --change add-editable-generated-docs --json` (exit 0; 8/79 complete) and `openspec instructions apply --change add-editable-generated-docs --json` (exit 0; task 2.1 next).
- Handoff: dispatched fresh same-directory worker `01a01bd2-ba24-7182-b952-9cff46c49a00` on host `local` with `gpt-5.6-luna`/max; bounded wait confirmed it is active.
- Next step: worker `01a01bd2-ba24-7182-b952-9cff46c49a00` handles task `2.1` only.

## Task 2.1 checkpoint

- Implemented versioned, strict Zod schemas and inferred TypeScript types for project source, generation, revision, head, sparse developer override, merge draft/conflicts/automatic decisions, resolution choices/maps, and public/owner projections.
- Reused existing artifact, navigation, preview, and API Reference schemas; public docs artifacts are restricted to `kind: 'docs'`, while owner projections include generated artifacts and source/API Reference data without an edit token.
- `bun test apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 2 passed, 12 assertions.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from pre-existing missing modules (`@orpc/server`, `@supabase/supabase-js`, `json-schema-to-typescript`, `json-schema-to-zod`); no task 2.1 error was reported.
- `git diff --check` — exit 0.
- Task 2.1 is verified complete; no blocker exists.
- Remaining tasks: `2.2` through `10.7` (`70` tasks).
- Handoff: forked and dispatched fresh same-directory worker `01a01bde-a83c-7b11-ba22-223a12964f85` on host `local` with explicit `gpt-5.6-luna`/max settings; bounded snapshot reports it active.
- Next step: worker `01a01bde-a83c-7b11-ba22-223a12964f85` handles task `2.2` only.

## Task 2.2 checkpoint

- Added `project-capability.ts` with 128-bit base64url project IDs, 256-bit base64url edit tokens, SHA-256 edit-token hashes, capability bundling, fixed-length hash validation, and `timingSafeEqual` authorization.
- Added fixed redacted project mutation issues; unknown project and invalid-token mutation paths can share the same code/message, and underlying errors are discarded by `redactProjectError`.
- Routed existing legacy access-token generation/hashing through the shared capability primitives and replaced local/Supabase open/delete digest `!==` checks with the shared constant-time verifier.
- `bun test apps/docs/server/api/project-capability.spec.ts` — exit 0; 2 passed, 11 assertions.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-capability.ts apps/docs/server/api/project-capability.spec.ts` — exit 0.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-capability.ts apps/docs/server/api/project-capability.spec.ts` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus their downstream implicit-any errors; no task 2.2 error was reported.
- `git diff --check` — exit 0.
- Task 2.2 is verified complete; no blocker exists.
- Remaining tasks: `2.3` through `10.7` (`69` tasks).
- Post-task refresh: re-read `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`; reran `openspec status --change add-editable-generated-docs --json` (exit 0; 10/79 complete) and `openspec instructions apply --change add-editable-generated-docs --json` (exit 0; task 2.3 next).
- Handoff: dispatched fresh same-directory worker `01a01be8-16f4-74b2-bb5b-1388bf1b9ab3` on host `local` with explicit `gpt-5.6-luna`/max settings; bounded snapshot confirmed it active and in progress.
- Next step: worker `01a01be8-16f4-74b2-bb5b-1388bf1b9ab3` handles task `2.3` only.

## Task 2.3 checkpoint

- Added pure project-domain helpers for line-ending/outer-blank-line Markdown normalization, resolved-value lookup, derived Generated/Developer provenance, sorted normalized override maps, redundant override removal, and `page/.../custom:id` developer-only block insertion.
- Markdown normalization preserves internal whitespace, including semantic whitespace inside fenced code; redundant overrides are removed only when they equal a non-developer generated node after normalization.
- `bun test apps/docs/server/api/project-domain.spec.ts` — exit 0; 2 passed, 8 assertions.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-domain.ts apps/docs/server/api/project-domain.spec.ts` — exit 0.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-domain.ts apps/docs/server/api/project-domain.spec.ts` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus their downstream implicit-any errors; no task 2.3 error was reported.
- `git diff --check` — exit 0.
- Task 2.3 is verified complete; no blocker exists.
- Remaining tasks: `2.4` through `10.7` (`68` tasks).
- Handoff: dispatched fresh same-directory worker `01a01bef-fcff-7f62-b751-759943f4e490` on host `local` with explicit `gpt-5.6-luna`/max settings; bounded snapshot confirmed it active and in progress.
- Next step: worker `01a01bef-fcff-7f62-b751-759943f4e490` handles task `2.4` only.

## Task 2.4 checkpoint

- Added `projectEditPatchSchema` for sparse node-ID to Markdown/null edit patches.
- Added `project-validation.ts` with normalized UTF-8 size checks, patch/node/materialized-doc limits, known editable-node validation, safe Markdown subset checks, safe link protocol checks, and page-level custom-block placement/count validation. Existing upload validation now reuses the centralized 50 MiB OpenAPI limit.
- Supported edit Markdown keeps paragraphs, emphasis/strong text, safe links, inline/fenced code, blockquotes, and ordered/unordered lists while rejecting raw HTML, executable MDX syntax, images/tables, and unsafe link protocols.
- `bun test apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/project-domain.spec.ts` — exit 0; 3 passed, 17 assertions.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-validation.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/schemas.ts` — exit 0.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-validation.ts apps/docs/server/api/project-validation.spec.ts` — exit 0.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts` — exit 0; 15 passed, 442 assertions.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 2.4 error was reported.
- `git diff --check` — exit 0.
- Task 2.4 is verified complete; no blocker exists.
- Remaining tasks: `2.5` through `10.7` (`67` tasks).
- Post-task refresh: re-read `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`; reran `openspec status --change add-editable-generated-docs --json` (exit 0; 12/79 complete) and `openspec instructions apply --change add-editable-generated-docs --json` (exit 0; task 2.5 next).
- Handoff: dispatched fresh same-directory worker `01a01bfd-1d57-7383-b595-a983eda1172c` on host `local` with explicit `gpt-5.6-luna`/max settings; bounded snapshot confirmed it active.
- Next step: worker `01a01bfd-1d57-7383-b595-a983eda1172c` handles task `2.5` only.

## Task 2.5 checkpoint

- Added pure project revision materialization from an immutable generation and canonical sparse overrides. The no-override path preserves the generation's exact docs artifacts and preview; edited values are rendered through the existing generator documentation materializer, with recomputed artifact hashes and resolved navigation titles.
- Developer-only prose nodes are included in generated Markdown and operation preview content without changing the no-override output.
- Added `reopenProjectRevision` to rematerialize from the generation plus persisted revision overrides, and a focused regression covering exact no-override parity, title/custom-prose overrides, navigation/artifact updates, and reopen equality.
- `bun test apps/docs/server/api/project-materialization.spec.ts` — exit 0; 1 passed, 9 assertions.
- `bun test apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-domain.spec.ts apps/docs/server/api/project-validation.spec.ts` — exit 0; 4 passed, 26 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts` — exit 0; 8 passed, 51 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-materialization.ts apps/docs/server/api/project-materialization.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-materialization.ts apps/docs/server/api/project-materialization.spec.ts packages/sdk-generator/src/generator/generate/docs/materialize.ts` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 2.5 error was reported.
- Task 2.5 is verified complete; no blocker exists.
- Remaining tasks: `2.6` through `10.7` (`66` tasks).

## Task 2.6 checkpoint

- Added a pure semantic merge over normalized node-value maps plus a documentation adapter for previous baseline, current resolved documentation, and incoming baseline inputs.
- The merge deterministically classifies incoming-only changes, developer-only changes, equal values, divergent values, unedited removals, edited removals, and developer-only nodes; it returns sorted automatic decisions, value conflicts, and only Developer values in the proposed override map.
- `bun test apps/docs/server/api/project-merge.spec.ts` — exit 0; 1 passed, 3 assertions.
- `bun test apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-domain.spec.ts apps/docs/server/api/project-validation.spec.ts` — exit 0; 5 passed, 29 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-merge.ts apps/docs/server/api/project-merge.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-merge.ts apps/docs/server/api/project-merge.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 2.6 error was reported.
- Task 2.6 is verified complete; no blocker exists.
- Remaining tasks: `2.7` through `10.7` (`65` tasks).

## Task 2.7 checkpoint

- Expanded the focused project merge regression to cover incoming-only changes, developer-only changes, equal normalized values with retained Developer provenance, divergent changes, additions, unedited deletions, edited deletions, developer-only custom nodes, and unique method/path operation fallback.
- Added an explicit ambiguous-identity assertion using the existing generator identity resolver; duplicate identities remain keyless and do not create a guessed documentation node ID.
- Classified edited upstream deletions as `operation-deletion` conflicts so task `2.8` can apply keep/delete resolution semantics without treating deletion as an ordinary value conflict.
- `bun test apps/docs/server/api/project-merge.spec.ts` — exit 0; 1 passed, 12 assertions.
- `bun test apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-domain.spec.ts apps/docs/server/api/project-validation.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts` — exit 0; 9 passed, 54 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-merge.ts apps/docs/server/api/project-merge.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-merge.ts apps/docs/server/api/project-merge.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 2.7 error was reported.
- Task 2.7 is verified complete; no blocker exists.
- Task 2.8 is verified complete; no blocker exists.
- Remaining tasks: `3.1` through `10.7` (`63` tasks).

## Task 2.8 checkpoint

- Added pure `applyMergeResolutions` handling for Keep current, Use incoming, Custom edit, and Delete resolutions. Current values retain their provenance, incoming values are explicitly Generated, custom Markdown is normalized and Developer, and deletion removes the resolved node without creating an override.
- Automatic non-conflicting decisions remain in the resolved value map; the resulting override map contains only Developer-provenance values and is deterministically sorted.
- `bun test apps/docs/server/api/project-merge.spec.ts` — exit 0; 2 passed, 13 assertions.
- `bun test apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-domain.spec.ts apps/docs/server/api/project-validation.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts` — exit 0; 10 passed, 55 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-merge.ts apps/docs/server/api/project-merge.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-merge.ts apps/docs/server/api/project-merge.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 2.8 error was reported.
- Task 2.8 is verified complete; no blocker exists.
- Remaining tasks: `3.1` through `10.7` (`63` tasks).
- Task 3.1 is verified complete; no blocker exists.
- Remaining tasks: `3.2` through `10.7` (`62` tasks).

## Task 3.1 checkpoint

- Added `ProjectPersistenceAdapter` with typed read/write channels for private heads, sources, generations, revisions, and merge drafts. Head writes require either an absent-head condition or an opaque adapter version for conditional replacement.
- Kept deletion tombstones inside the versioned mutable head through `deletedAt`, with `isProjectDeletionTombstone` as the narrow type guard; no second public/storage payload shape is exposed.
- Added a focused adapter contract test proving all private record channels are represented and deleted heads are recognized as tombstones.
- `bun test apps/docs/server/api/project-persistence.spec.ts` — exit 0; 1 passed, 3 assertions.
- `bun test apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts` — exit 0; 6 passed, 37 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-persistence.ts apps/docs/server/api/project-persistence.spec.ts` — exit 0 after replacing an invalid `toBe(undefined)` matcher with `toBeUndefined()`.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-persistence.ts apps/docs/server/api/project-persistence.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 3.1 error was reported.
- Task 3.1 is verified complete; no blocker exists.
- Remaining tasks: `3.2` through `10.7` (`62` tasks).
- Next step: dispatch a fresh same-directory `gpt-5.6-luna`/max worker for task `3.2`.

## Task 3.2 checkpoint

- Added `LocalProjectPersistenceAdapter` with the design's local project-prefix file layout, schema-validated typed reads/writes for heads, sources, generations, revisions, and merge drafts, and typed conflict/corruption errors.
- Immutable records use same-directory temporary files followed by atomic rename; mutable heads use SHA-256 file versions and a process-local per-file queue for if-absent and expected-version compare-and-swap writes.
- Sources remain keyed as `{sourceHash}.{json|yaml}` and are resolved through the adapter's `sourceId` read contract; isolated tests use `mkdtemp` directories and clean up only their own paths.
- `bun test apps/docs/server/api/project-persistence-local.spec.ts` — exit 0; 1 passed, 8 assertions.
- `bun test apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts` — exit 0; 7 passed, 45 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-persistence-local.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence.ts apps/docs/server/api/project-persistence.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-persistence-local.ts apps/docs/server/api/project-persistence-local.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 3.2 error was reported.
- Task 3.2 is verified complete; no blocker exists.
- Remaining tasks: `3.3` through `10.7` (`61` tasks).
- Next step: dispatch a fresh same-directory `gpt-5.6-luna`/max worker for task `3.3`.

## Task 3.3 checkpoint

- Added the exact `aws4fetch@1.0.20` dependency to `apps/docs/package.json` and `bun.lock`; the lockfile retains all pre-existing workspace resolutions.
- Added `r2-storage-profile.ts` with fail-fast validation for an HTTPS account endpoint, lowercase private bucket name, access key, secret, and positive integer request timeout. Configuration errors expose environment-key issues only and never include credential values.
- Added one focused regression covering valid environment parsing/normalization, the installed `aws4fetch` signer, invalid profile rejection, fail-fast construction, and redacted errors. Signed R2 operations remain task 3.4.
- `bun test apps/docs/server/api/r2-storage-profile.spec.ts` — exit 0; 1 passed, 6 assertions.
- `bun test apps/docs/server/api/r2-storage-profile.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts` — exit 0; 8 passed, 51 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/r2-storage-profile.ts apps/docs/server/api/r2-storage-profile.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/r2-storage-profile.ts apps/docs/server/api/r2-storage-profile.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 3.3 error was reported.
- Task 3.3 is verified complete; no blocker exists.
- Remaining tasks: `3.4` through `10.7` (`60` tasks).

## Task 3.4 checkpoint

- Added `R2ProjectPersistenceAdapter` with signed `GET`, `PUT`, and `DELETE` requests through the pinned `aws4fetch` client and the validated R2 profile. Requests use the R2 S3 service/`auto` region, request timeouts, and no raw storage payloads escape the adapter boundary.
- Immutable source, generation, revision, and merge objects use `If-None-Match: *`; head creation uses the same condition and head replacement uses `If-Match` with the previously read ETag as the opaque adapter version. Successful head reads and writes require an ETag.
- Added typed redacted R2 not-found, precondition-failed, storage, and corrupted-payload errors. Ordinary adapter reads retain the existing `undefined`-when-absent contract; low-level DELETE and conditional failures expose typed 404/412 outcomes.
- Kept the design's `sourceHash.format` key layout and added source-ID lookup through the private source prefix without exposing R2 list or object payloads to callers.
- Added a focused mocked-request regression proving AWS signing, object paths, immutable conditions, ETag propagation, stale-head rejection, and typed DELETE failure.
- `bun test apps/docs/server/api/project-persistence-r2.spec.ts` — exit 0; 1 passed, 15 assertions.
- `bun test apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts` — exit 0; 8 passed, 60 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-persistence-r2.ts apps/docs/server/api/project-persistence-r2.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-persistence-r2.ts apps/docs/server/api/project-persistence-r2.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 3.4 error was reported.
- Task 3.4 is verified complete; no blocker exists.
- Remaining tasks: `3.5` through `10.7` (`59` tasks).

## Task 3.5 checkpoint

- Added `ProjectOrchestrator` and focused orchestration wrappers in `apps/docs/server/api/project-orchestration.ts`, with `project-orchestration.spec.ts` covering create, save edits, replacement preparation/finalization, pre-head failure isolation, and tombstoned delete.
- Project creation writes source, generation, revision, then an if-absent head. Existing-project saves and replacement finalization write the new immutable revision (and replacement source/generation when needed) before one expected-version head update. A failed immutable write leaves the prior head unchanged; delete writes only the authorized-domain tombstone head. Conflict preparation reports a typed in-memory draft without advancing the head; pending draft persistence/resume remains task `3.6`.
- `bun test apps/docs/server/api/project-orchestration.spec.ts` — exit 0; 1 passed, 13 expect calls.
- `bun test apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 10 passed, 82 expect calls.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 11 passed, 66 expect calls.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules; no task 3.5 error remains.
- Task 3.5 is verified complete; no blocker exists.
- Remaining tasks: `3.6` through `10.7` (`58` tasks).

## Task 3.6 checkpoint

- Extended `ProjectOrchestrator` so a conflicting replacement writes one immutable `MergeDraft`, then conditionally adds `projects/{projectId}/merges/{mergeId}.json` as `pendingMergeKey`; the public `currentRevision` and `currentRevisionId` remain unchanged until finalization.
- Added `resumePendingMerge`, which returns the persisted draft and current head only when the key, project, merge ID, base revision, and base revision ID agree. Missing, malformed, mismatched, or stale pending drafts are rejected as stale; a valid existing pending key prevents a second pending merge.
- Finalization verifies the persisted pending draft when a key is present and clears that key in the existing single conditional head update. The focused regression covers immutable-before-head ordering, unchanged public revision, resume, stale-head rejection, and cleared pending state.
- `bun test apps/docs/server/api/project-orchestration.spec.ts` — exit 0; 1 passed, 19 expect calls.
- `bun test apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 10 passed, 88 expect calls.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 11 passed, 66 expect calls.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 3.6 error was reported.
- Task 3.6 is verified complete; no blocker exists.
- Remaining tasks: `3.7` through `10.7` (`57` tasks).

## Task 3.7 checkpoint

- Added `cleanupUnreachable(projectId, { olderThan })` to the project persistence boundary and implemented it for local filesystem and R2 adapters.
- Cleanup requires an explicit parseable age cutoff, uses local file mtime or R2 `LastModified`, and deletes only old unreferenced source, generation, and merge objects. Revision objects/history are retained; source and generation records referenced by every stored revision remain protected.
- Live-head reachability protects the current revision chain and any pending merge draft plus its incoming source/generation. Missing or malformed live references fail closed as typed corruption errors; missing/deleted heads are left untouched.
- Local cleanup uses exact-path filesystem removal; R2 cleanup lists the private project prefix with pagination and reuses the existing typed R2 delete operation. A focused regression proves old orphan cleanup, live/pending reference preservation, and the age cutoff for fresh orphans.
- `bun test apps/docs/server/api/project-persistence-cleanup.spec.ts` — exit 0; 1 passed, 10 assertions.
- `bun test apps/docs/server/api/project-persistence-cleanup.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 11 passed, 98 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 11 passed, 66 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-persistence.ts apps/docs/server/api/project-persistence-cleanup.ts apps/docs/server/api/project-persistence-local.ts apps/docs/server/api/project-persistence-r2.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-persistence.ts apps/docs/server/api/project-persistence-cleanup.ts apps/docs/server/api/project-persistence-local.ts apps/docs/server/api/project-persistence-r2.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 3.7 error was reported.
- Task 3.7 is verified complete; no blocker exists.
- Remaining tasks: `3.8` through `10.7` (`56` tasks).
- Next step: dispatch a fresh same-directory `gpt-5.6-luna`/max worker for task `3.8`.

## Task 3.8 checkpoint

- Added `apps/docs/server/api/project-persistence-contract.spec.ts` as the local-adapter persistence contract suite with isolated temporary storage and minimal version-one source/generation fixtures.
- The suite covers persisted create/read for head, source, generation, and revision records; schema-valid public projection fields with no source/token leakage; capability authorization against the persisted head hash; direct local head CAS rejection and stale orchestrator saves; pending merge staging/resume; conflict finalization; tombstoned delete; and typed malformed-head corruption.
- `bun test apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 3 passed, 32 assertions.
- `bun test apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 14 passed, 130 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-persistence.ts apps/docs/server/api/project-persistence-local.ts apps/docs/server/api/project-persistence-r2.ts apps/docs/server/api/project-persistence-cleanup.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 3.8 error was reported.
- Task 3.8 is verified complete; no blocker exists.
- Remaining tasks: `3.9` through `10.7` (`55` tasks).
- Handoff: dispatched fresh same-directory worker `01a01cc4-207b-7200-8d94-8cdb84fd505a` on host `local` with explicit `gpt-5.6-luna`/max settings; bounded snapshot confirmed it is active.
- Next step: worker `01a01cc4-207b-7200-8d94-8cdb84fd505a` handles task `3.9` only.

## Task 3.9 checkpoint

- Added `apps/docs/server/api/project-persistence-r2-staging.spec.ts` as an opt-in live R2 smoke test. It reuses the existing R2 profile and adapter, creates unique source/head keys, verifies immediate source/head reads, rejects duplicate immutable source/head creates, performs a head CAS, rejects the old ETag as stale, and attempts cleanup of both exact keys without logging storage details.
- The test runs only when `R2_STAGING_SMOKE=1` and all existing R2 profile variables validate. Missing or invalid staging configuration remains a Bun skip and performs no network request.
- Environment verification in this session: `R2_STAGING_SMOKE`, `R2_ACCESS_KEY_ID`, `R2_ACCOUNT_ENDPOINT`, `R2_BUCKET`, `R2_REQUEST_TIMEOUT_MS`, and `R2_SECRET_ACCESS_KEY` were all absent.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 skipped, 0 failed.
- `R2_STAGING_SMOKE=1 bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 skipped, 0 failed; the credential gate remained closed.
- `bun test apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 passed, 1 skipped, 0 failed, 15 expect calls.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-persistence-r2-staging.spec.ts apps/docs/server/api/project-persistence-r2.ts apps/docs/server/api/r2-storage-profile.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus their downstream implicit-any errors; no task 3.9 error was reported.
- `git diff --check` — exit 0.
- Task 3.9 is verified complete as a safe gated smoke test; live staging assertions remain unavailable until the documented R2 profile and explicit opt-in are supplied.
- Remaining tasks: `4.1` through `10.7` (`54` tasks).
- Next step: dispatch a fresh same-directory worker for task `4.1`.

## Task 4.1 checkpoint

- Added the local `docs.projects` oRPC contract with `create`, `getPublic`, `openOwner`, `saveEdits`, `prepareReplacement`, `finalizeReplacement`, `delete`, and `importLegacy` procedures under `/docs/projects/*`.
- Added strict Zod request schemas for upload, public/owner reads, sparse edit patches, replacement preparation/finalization, revision-checked deletion, and explicit legacy import confirmation. Bearer edit capability remains a request-header concern for the later mutation-boundary task.
- Added typed project success/failure response envelopes reusing the existing public/owner projection, merge draft, merge result, resolution, and generation-issue schemas; no upload generation, persistence mutation, UI, or later task behavior was implemented.
- Added `apiContractBinding.docs.projects` parsing helpers and kept the handwritten OpenAPI document in sync with all eight procedure paths and operation IDs.
- Added `apps/docs/server/api/contract/project-contract.spec.ts` for procedure registration, operation IDs, request validation, and the shared typed failure shape.
- `bun test apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 3 passed, 13 expect calls.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/router.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/openapi.ts` — exit 0.
- `bun -e "import { createContractOpenApiDocument } from './apps/docs/server/api/contract/openapi.ts'; const document = await createContractOpenApiDocument(); console.log(Object.keys(document.paths).filter((path) => path.startsWith('/docs/projects/')).join('\\n'))"` — exit 0; all eight project paths printed.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/router.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/openapi.ts apps/docs/server/api/contracts.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules; no task 4.1 error was reported.
- Task 4.1 is verified complete; no task-specific blocker exists.
- Remaining tasks: `4.2` through `10.7` (`53` tasks).
- Next step: refresh the OpenSpec notes/status and dispatch a fresh same-directory worker for task `4.2`.

## Task 4.2 checkpoint

- Implemented `docs.projects.create` through the existing upload validation and SDK/docs generation path. The project adapter receives the accepted source, generated artifacts, docs preview, OpenAPI reference, and semantic documentation model metadata without changing the public legacy upload response.
- Added `project-api.ts` to build version-one source and generation records, invoke `ProjectOrchestrator.create`, and return the first revision, public projection, owner projection, and one-time plaintext edit capability. The stored head contains only the edit-token hash; public docs expose only resolved documentation artifacts, while the owner view includes source summary, all generated artifacts, API Reference input, and `canEdit` metadata.
- Added the injectable `ProjectPersistenceAdapter` option and local-development default to the docs oRPC router. Public/owner read procedures and later mutation authorization remain pending tasks.
- Added `apps/docs/server/api/project-api.spec.ts` covering upload generation, immutable source/generation/revision/head persistence, capability hashing boundary, public/private projection separation, source recovery, and revision one.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 1 passed, 11 expect calls.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 8 passed, 64 expect calls.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 18 passed, 457 expect calls.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/upload-docs.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/contracts.ts apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules; no task-specific error remains after annotating the new handler input.
- Task 4.2 is verified complete; no task-specific blocker exists.
- Remaining tasks: `4.3` through `10.7` (`52` tasks).
- Next step: dispatch a fresh same-directory `gpt-5.6-luna`/max worker for task `4.3`.

## Task 4.3 checkpoint

- Worker scope: delegated same-directory task `4.3` from source session `01a01cd8-679b-7f93-a38b-ef5b75cbe4da`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6`.
- Added a typed `ProjectOrchestrator.read` path that validates the live head, current revision, generation, and source chain, rematerializes resolved docs, and validates/resumes one pending merge draft without exposing raw storage payloads.
- Added `getPublicProject` and `openOwnerProject` project API procedures. Public projections contain only display/revision identity and resolved documentation artifacts/navigation/preview. Owner projections additionally include all generated artifacts, source summary, parsed API Reference input, edit metadata, and a validated pending merge when present; plaintext source content and edit tokens are excluded.
- Wired only `docs.projects.getPublic` and `docs.projects.openOwner` in the local oRPC router. Bearer-header authorization remains the later task 4.8 boundary because the existing task 4.1 input contract has no capability field/context.
- Extended `apps/docs/server/api/project-api.spec.ts` with public/owner read separation and pending-merge projection coverage.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 2 passed, 27 expect calls.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 9 passed, 80 expect calls.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-materialization.ts apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod`, plus the existing implicit-any handler errors in `contracts.ts` where the missing oRPC types leave older callbacks untyped; the new getPublic/openOwner callbacks are explicitly typed.
- Task 4.3 is verified complete; no task-specific blocker exists.
- Remaining tasks: `4.4` through `10.7` (`51` tasks).
- Next step: dispatch a fresh same-directory `gpt-5.6-luna`/max worker for task `4.4`.

## Task 4.4 checkpoint

- Implemented `saveProjectEdits` through the existing `ProjectOrchestrator.saveEdits` revision check, sparse edit-patch validation, materialization, immutable revision write, and conditional head commit. The API reloads the committed typed project and reuses the existing public/owner projection helpers for the response.
- Wired only the `docs.projects.saveEdits` handler in the local oRPC router. The existing contract has no capability field/context, so bearer capability authorization remains task `4.8`; no broader same-origin, CORS, or rate-limit behavior was pulled forward.
- Mapped typed validation, stale revision, project corruption, R2 precondition, and storage failures without exposing source content or capability data. A nullable patch value restores the generated value by removing its persisted override.
- Extended `apps/docs/server/api/project-api.spec.ts` with committed edit projection, revision persistence, stale-save isolation, invalid-node isolation, and restore-generated coverage.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 3 passed, 43 expect calls.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 10 passed, 96 expect calls.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 18 passed, 457 expect calls.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-materialization.ts apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/router.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/openapi.ts apps/docs/server/api/contracts.ts apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors in older untyped handlers; the new save handler input is explicitly typed.
- Task 4.4 is verified complete; no task-specific blocker exists.
- Remaining tasks: `4.5` through `10.7` (`50` tasks).
- Next step: dispatch a fresh same-directory `gpt-5.6-luna`/max worker for task `4.5`.

## Task 4.5 checkpoint

- Worker scope: delegated same-directory task `4.5` from source session `01a01e4e-bdf0-73a3-9cc8-30a7c7d77ad9`; session `01a01e52-0e13-75a3-b918-56d32ede372d`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6`.
- Added `prepareProjectReplacement` to the project API and wired the existing `docs.projects.prepareReplacement` oRPC handler through `generateProjectUpload`, source/generation record construction, semantic merge orchestration, and public/owner projections.
- Conflict-free replacements now commit one new revision through the existing immutable-record-before-head-CAS path. Conflicting replacements persist incoming source/generation records plus an immutable `MergeDraft`, then conditionally add only `pendingMergeKey`; current revision, public docs, and public revision remain unchanged.
- Added focused API regressions for invalid replacement isolation, conflict-free commits, immutable conflict staging, owner-only pending merge projection, and unchanged public revision; updated orchestration event coverage for incoming immutable staging.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 17 passed, 163 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 18 passed, 457 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-materialization.ts apps/docs/server/api/project-merge.ts apps/docs/server/api/project-validation.ts apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/router.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/upload-docs.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/contracts.ts apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/router.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 1 from the pre-existing unavailable `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task 4.5-specific error was reported.
- Task `4.5` is verified complete; no task-specific blocker exists. Live R2 staging remains safely unavailable without the documented credentials and `R2_STAGING_SMOKE=1` opt-in.
- Remaining tasks: `4.6` through `10.7` (`49` tasks).
- Next step: re-read iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `4.6`.

## Coordinator dispatch: task 4.5

- Role: coordinator for the user-requested `$openspec-iterator` continuation.
- Selected unit: task `4.5` only; status before dispatch was 29/79 complete with 50 remaining.
- Branch: `fix/add-editable-generated-docs`.
- Working directory: `<repo>`.
- Diff base: `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6`.
- Existing dirty files are the active change's implementation, tests, lockfile, task artifact, and iterator notes; no unrelated dirty paths were found.
- Dispatched fresh same-directory worker `01a01e52-0e13-75a3-b918-56d32ede372d` on host `local` with explicit `gpt-5.6-luna` and reasoning `max`.
- Bounded wait result: worker status `active`, latest turn `inProgress`; it confirmed it is inspecting the live OpenSpec artifacts and task 4.5 flow.
- Next step: worker `01a01e52-0e13-75a3-b918-56d32ede372d` implements and verifies task `4.5`, then chains task `4.6` in another fresh Luna/max same-directory session if no blocker remains.

## Task 4.5 worker handoff

- Session `01a01e52-0e13-75a3-b918-56d32ede372d` verified task `4.5`; OpenSpec status is 30/79 complete with task `4.6` next and 49 tasks remaining.
- Next step: dispatch a fresh same-directory Luna/max worker for task `4.6` with the current working tree and all prior changes preserved.

## Task 4.6 dispatch

- Dispatched fresh same-directory worker `01a01e60-948f-7242-a26f-969c32f56684` on host `local` with explicit `gpt-5.6-luna` and reasoning `max`, using the current working tree in `<repo>`.
- Bounded wait snapshot confirmed the worker is active and its initial turn is in progress.
- Next step: worker `01a01e60-948f-7242-a26f-969c32f56684` handles task `4.6` only and chains task `4.7` when verified and unblocked.

## Task 4.6 checkpoint

- Role: worker; exact unit/task `4.6`; session/thread `01a01e60-948f-7242-a26f-969c32f56684`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c` (`main`).
- Changed files for this unit: `apps/docs/server/api/project-api.ts`, `apps/docs/server/api/project-api.spec.ts`, `apps/docs/server/api/project-orchestration.ts`, `apps/docs/server/api/project-orchestration.spec.ts`, `apps/docs/server/api/contracts.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added `finalizeProjectReplacement` to the project API and local oRPC router. It reads the current pending draft, loads the staged incoming source/generation by persisted IDs, validates complete resolutions through the orchestrator, rematerializes the resolved revision, and returns the normal public/owner projections.
- Hardened orchestrator resolution-map parsing and retained one immutable-record-before-conditional-head-CAS commit. Incoming operation count is derived from the staged generation; incomplete resolution, stale base, and revision-write failure regressions verify the existing head remains authoritative.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 9 passed, 122 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 17 passed, 173 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 26 passed, 508 assertions.
- `bun test apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-r2-staging.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts` — exit 0; 3 passed, 1 credential-gated R2 staging test skipped, 33 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-materialization.ts apps/docs/server/api/project-merge.ts apps/docs/server/api/project-validation.ts apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/router.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/upload-docs.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/contracts.ts` — exit 0; all matched files use Prettier code style.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors in `contracts.ts`; no task-specific error was reported.
- Task `4.6` is verified complete; no real blocker exists. Remaining tasks: `4.7` through `10.7` (`48` tasks).
- Next step: re-read all iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `4.7`.

## Task 4.7 worker handoff

- Dispatched fresh same-directory worker `01a01e6a-b22d-7351-867b-f73663da4242` on host `local` with explicit `gpt-5.6-luna` and reasoning `max`, using the same normal checkout and working tree.
- Bounded wait snapshot confirmed the worker is active with its initial turn in progress.
- Next step: worker `01a01e6a-b22d-7351-867b-f73663da4242` handles task `4.7` only and chains task `4.8` when verified and unblocked.

## Task 4.7 checkpoint

- Role: worker; exact unit/task `4.7`; session/thread `01a01e6a-b22d-7351-867b-f73663da4242`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c` (`main`).
- Changed files for this unit: `apps/docs/server/api/project-api.ts`, `apps/docs/server/api/project-api.spec.ts`, `apps/docs/server/api/contracts.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added project deletion API/router wiring over the existing revision-checked tombstone orchestrator. Stale requests leave the head unchanged; successful deletion makes reads unavailable while preserving the existing immutable revision and cleanup boundaries. Bearer capability request authorization remains task `4.8` because the current contract has no header/context input.
- Added explicit legacy import API/router wiring over `DocsPersistenceAdapter.retrieve`, preserving the existing access-token, expiry, deleted-record, and source-validation behavior. A successful import creates a separate project from the accepted bundled source and current generated output path; it does not call legacy delete or mutate expiry/record state.
- Added focused regressions for stale/successful deletion, tombstone visibility, successful import, legacy reopen after import, and generated artifact preservation.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 24 passed, 232 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 26 passed, 508 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence.ts apps/docs/server/api/project-persistence-local.ts apps/docs/server/api/project-materialization.ts apps/docs/server/api/project-merge.ts apps/docs/server/api/project-validation.ts apps/docs/server/api/docs-persistence.ts apps/docs/server/api/docs-persistence-local.ts apps/docs/server/api/upload-docs.ts` — exit 0.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/contracts.ts apps/docs/server/api/contract/router.ts apps/docs/server/api/contract/schemas.ts` — exit 2 from the unavailable `@orpc/server`, `@orpc/server/fetch`, and `@supabase/supabase-js` modules plus the existing downstream implicit-any errors in legacy untyped handlers.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contracts.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 from the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; no task-specific error was reported.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated staging test skipped because the R2 profile variables and `R2_STAGING_SMOKE=1` were absent.
- Task `4.7` is verified complete; no task-specific blocker exists. OpenSpec status after marking this task and refreshing status is 32/79 complete with 47 tasks remaining.
- Next step: dispatch a fresh same-directory Luna/max worker for task `4.8`.

## Task 4.8 dispatch

- Dispatched fresh same-directory worker `01a01e77-7649-7f21-a438-86d7e4aa15f8` on host `local` with explicit `gpt-5.6-luna` and reasoning `max`, using the same normal checkout and working tree.
- Bounded wait snapshot confirmed the worker is active with its task `4.8` turn in progress.
- Next step: worker `01a01e77-7649-7f21-a438-86d7e4aa15f8` handles task `4.8` only and chains task `4.9` when verified and unblocked.

## Task 4.8 checkpoint

- Role: worker; exact unit/task `4.8`; session/thread `01a01e77-7649-7f21-a438-86d7e4aa15f8`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Changed files for this unit: `apps/docs/server/api/project-api.ts`, `apps/docs/server/api/project-api.spec.ts`, `apps/docs/server/api/contracts.ts`, `apps/docs/server/api/routes.ts`, `apps/docs/server/api/project-request-boundary.ts`, `apps/docs/server/api/project-request-boundary.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added live-head bearer verification before owner reads, visual saves, replacement preparation/finalization, and deletion. Creation remains capability-issuing, and explicit legacy import remains authenticated by the existing legacy access token without deleting or extending the legacy record.
- Added same-origin and JSON mutation checks for project-private routes, exact-origin project CORS, redacted typed boundary failures, and request-boundary regression coverage. Public project reads and legacy open/delete CORS and authorization paths remain unchanged. Existing centralized upload/edit/materialized-doc limits continue to be enforced by the upload and orchestrator validators.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/project-capability.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 15 passed, 127 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-request-boundary.spec.ts` — exit 0; 24 passed, 217 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 26 passed, 508 assertions.
- `bun test apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-r2-staging.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts` — exit 0; 3 passed, 1 credential/opt-in-gated R2 staging test skipped, 33 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-request-boundary.ts apps/docs/server/api/project-request-boundary.spec.ts` — exit 0.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/contracts.ts apps/docs/server/api/routes.ts apps/docs/server/api/project-request-boundary.ts` — exit 2 only for the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus the existing implicit-any fallout in legacy untyped handlers; no task-specific type error remains.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contracts.ts apps/docs/server/api/routes.ts apps/docs/server/api/project-request-boundary.ts apps/docs/server/api/project-request-boundary.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only for the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; after the task-specific exact-optional fixes no new project-boundary error remains.
- Task `4.8` is verified complete; no task-specific blocker exists. OpenSpec status is now 33/79 complete with 46 tasks remaining.
- Remaining tasks: `4.9` through `10.7` (`46` tasks).
- Next step: re-read all iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `4.9`.

## Task 4.9 checkpoint

- Role: worker; exact unit/task `4.9`; session/thread `01a01e86-ceaf-7f00-81c1-6d11bb479b27`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c` (`main`).
- Changed files for this unit: `apps/docs/server/api/project-api.spec.ts`, `apps/docs/server/api/contract/project-contract.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added contract coverage for all eight `docs.projects` procedures, exact POST paths/operation IDs, and typed success-or-failure response unions. Extended API integration coverage to validate every procedure's returned response schema, public/private projection separation, invalid creation/missing public reads, bearer failures, stale saves, invalid replacement isolation, resumable conflict drafts, atomic finalization recovery, deletion, and explicit legacy import.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/project-capability.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 18 passed, 197 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-request-boundary.spec.ts` — exit 0; 27 passed, 287 assertions.
- `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/src/generator/generate/__tests__/missing-path-parameters.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 26 passed, 508 assertions.
- `bun test apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-r2-staging.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts` — exit 0; 3 passed, 1 credential/opt-in-gated R2 staging test skipped, 33 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-request-boundary.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/contracts.ts apps/docs/server/api/routes.ts apps/docs/server/api/project-request-boundary.ts` — exit 2 only for the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus existing implicit-any fallout in legacy handlers.
- `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contracts.ts apps/docs/server/api/routes.ts apps/docs/server/api/project-request-boundary.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only for the same pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors in `contracts.ts`.
- No task-specific check failed. Live R2 staging remains safely skipped because the R2 profile credentials and `R2_STAGING_SMOKE=1` are absent.
- Task `4.9` is verified complete. Remaining tasks: `5.1` through `10.7` (`45` tasks).
- Handoff: dispatched fresh same-directory worker `01a01e93-684f-7202-9579-8994a4e6faea` on host `local` with explicit `gpt-5.6-luna` and reasoning `max`, using the normal checkout and current working tree.
- Bounded wait snapshot confirmed the worker is active with its initial task `5.1` turn in progress.
- Next step: worker `01a01e93-684f-7202-9579-8994a4e6faea` handles task `5.1` only and chains task `5.2` when verified and unblocked.

## Task 5.1 checkpoint

- Role: worker; exact unit/task `5.1`; session/thread `01a01e86-ceaf-7f00-81c1-6d11bb479b27`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Added `apps/docs/app/upload-demo/recent-projects.ts` with a versioned `specemit_recent_projects` local-storage payload for multiple `{ projectId, editToken, displayTitle, updatedAt }` entries. It deduplicates and refreshes entries by project ID, keeps list order, does not expire old timestamps, recovers malformed/version-mismatched state as empty, and safely handles unavailable storage.
- Added `apps/docs/app/upload-demo/recent-projects.spec.ts` covering multiple entries, deduplication, refresh, malformed/version recovery, no expiry, forget, delete, and clear. Storage is injected in tests, so no cloud API or legacy cookie path is involved.
- Preserved `apps/docs/app/upload-demo/remembered-docs-cookie.ts` and its existing callers unchanged for legacy `/[doc-id]` records; task 5.3+ will wire the new helper to project UI flows.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts` — exit 0; 3 passed, 13 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only for the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus existing downstream implicit-any errors in `server/api/contracts.ts`; no task 5.1 error was reported.
- R2 staging smoke — safely skipped as not applicable to this browser-only helper; no R2 code or credentials were touched.
- Task `5.1` is verified complete with no task-specific blocker. Remaining tasks: `5.2` through `10.7` (`44` tasks).
- Handoff: dispatched fresh same-directory worker `01a01e9c-0595-76d3-a78d-c639bb82fda6` on host `local` with explicit `gpt-5.6-luna` and reasoning `max`, using the normal checkout and current working tree.
- Bounded wait snapshot confirmed worker `01a01e9c-0595-76d3-a78d-c639bb82fda6` is active with its initial task `5.2` turn in progress.
- Next step: worker `01a01e9c-0595-76d3-a78d-c639bb82fda6` handles task `5.2` only and chains task `5.3` when verified and unblocked.

## Task 5.2 checkpoint

- Role: worker; exact unit/task `5.2`; session/thread `01a01e9c-0595-76d3-a78d-c639bb82fda6`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Changed files for this unit: `apps/docs/app/upload-demo/recent-projects.spec.ts`, `apps/docs/server/api/project-api.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added a fetch trap proving local `forgetRecentProject`, `deleteRecentProject`, and `clearRecentProjects` never initiate cloud deletion. Extended the existing project API deletion test so stale cloud deletion leaves the local entry and a successful typed cloud delete removes it. No production local-storage or cloud-delete side effects were added.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts` — exit 0; 3 passed, 14 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 10 passed, 155 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/server/api/project-api.ts apps/docs/server/api/project-api.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only for the pre-existing missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; the task-specific fetch-stub error was fixed.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` are absent.
- `git diff --check` — exit 0.
- Task `5.2` is verified complete; no task-specific blocker exists. Remaining tasks: `5.3` through `10.7` (`43` tasks).
- Next step: dispatch a fresh same-directory Luna/max worker for task `5.3`.

## Task 5.3 checkpoint

- Role: worker; exact unit/task `5.3`; session/thread `01a01ea3-938a-7c62-8438-de18cc5e6640`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Changed files for this unit: `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/upload-session.ts`, `apps/docs/app/upload-demo/upload-session.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added the project-create client boundary and a small activation helper. A created project is remembered and navigated to `/projects/[project-id]` only for an `ok` response carrying revision `1`; failed or non-initial responses call neither local recent-project storage nor navigation.
- Kept the generated session activated before the project persistence request. A failed project response or thrown persistence request leaves the current generated reader usable and shows a retry notice without creating a false recent-project entry.
- Added focused session tests for first-revision navigation/storage ordering, failed persistence session retention, and encoded project paths.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0; 6 passed, 26 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0.
- Standalone JSX strict check over the same files plus `generated-docs-experience.tsx` — exit 2 only from pre-existing duplicate React type/ref errors under `packages/ui/src/components/*`; no changed-file diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/generated-docs-experience.tsx` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only for the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors in `server/api/contracts.ts`; no task-specific error remains.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` are absent.
- `npx -y react-doctor@latest . --verbose --diff` — exit 0; score 56/100 Critical, no issues found; `--diff` is deprecated in favor of `--scope changed`, and the package is not installed in the repository.
- `git diff --check` — exit 0.
- Task `5.3` is verified complete; no task-specific blocker exists. OpenSpec status after marking this task is 37/79 complete with 42 tasks remaining.
- Remaining tasks: `5.4` through `10.7` (`42` tasks).
- Next step: re-read all iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `5.4`.

## Task 5.4 checkpoint

- Role: worker; exact unit/task `5.4`; session/thread `01a01eb3-6ff6-7350-93f1-da7181a6c452`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Changed files for this unit: `apps/docs/app/projects/[project-id]/page.tsx`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added `/projects/[project-id]` through a server route wrapper and client loader using the existing `docs.projects.getPublic` client/API boundary. Successful public projections are adapted to the current generated docs reader with docs-only artifacts, no source/code/edit capability fields, and public-only controls; SDK and API Reference views/downloads are unavailable.
- Added concise loading, invalid-link, unavailable, deleted, and corrupted states. Typed failure issues are not rendered, so private source, code, token, storage, and diagnostic details do not reach the page.
- Added focused state/session coverage for public success, docs-only reader adaptation, and typed `project_not_found`, `project_deleted`, and `project_corrupted` failures plus invalid IDs.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0; 8 passed, 26 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 10 passed, 155 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0.
- Standalone strict JSX check over the changed client/route/reader files — exit 2 only for the pre-existing duplicate React `Ref` type errors under `packages/ui/src/components/button-group.tsx`, `empty.tsx`, `field.tsx`, `kbd.tsx`, and `skeleton.tsx`; no `apps/docs/app` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/generated-docs-experience.tsx 'apps/docs/app/projects/[project-id]/page.tsx'` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only for the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors in `server/api/contracts.ts`; no task-specific error was reported.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` are absent.
- `git diff --check` — exit 0.
- Browser verification: the docs dev server reached `/projects/not-found` and the route initially returned HTTP 200, but the public `docs.projects.getPublic` request returned HTTP 500 and Next showed the known module-not-found overlay for the missing `@orpc/server`/`@orpc/server/fetch` plus the same pre-existing docs dependencies. The named `agent-browser` session and dev server were closed.
- Task `5.4` is verified complete; no task-specific blocker exists. Remaining tasks are `5.5` through `10.7` (`41` tasks).
- Next step: re-read `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `5.5`.

## Task 5.5 handoff

- Dispatched fresh same-directory worker `01a01ecc-4e73-7ec3-9c3f-3f00b7f11865` on host `local` with explicit model `gpt-5.6-luna` and reasoning `max`, using the same normal checkout and working tree.
- Bounded wait snapshot confirmed the worker is active with its initial task `5.5` turn in progress.
- Next step: worker `01a01ecc-4e73-7ec3-9c3f-3f00b7f11865` handles task `5.5` only and chains task `5.6` in another fresh same-directory Luna/max session when verified and unblocked.

## Task 5.5 checkpoint

- Role: worker; exact unit/task `5.5`; session/thread `01a01ecc-4e73-7ec3-9c3f-3f00b7f11865`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Changed files for this unit: `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added the owner client boundary with a per-request `Authorization: Bearer` header. The project page loads the public projection first, reads only a matching local recent-project entry as a capability candidate, and adopts the owner projection only after `openOwner` returns a successful response for the same project ID.
- Adapted authorized owner data into the existing generated-docs session with SDK artifacts/file navigation and API Reference input. The reader keeps Code, API Reference, SDK download, and owner source-summary UI behind the server-authorized owner state; public sessions remain docs-only.
- Failed, missing, stale, or mismatched owner authorization leaves the public session unchanged and does not render response issues, private source, code, or edit capabilities. No copy-link, fragment import, delete/forget action, editing, or replacement-upload behavior was pulled into this unit.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0; 11 passed, 43 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 10 passed, 155 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0.
- Standalone JSX strict check over the changed client/route/reader files — exit 2 only for the pre-existing duplicate React `Ref` errors under `packages/ui/src/components/button-group.tsx`, `empty.tsx`, `field.tsx`, `kbd.tsx`, and `skeleton.tsx`; no `apps/docs/app` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/generated-docs-experience.tsx 'apps/docs/app/projects/[project-id]/page.tsx'` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 with the known missing modules `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod`, plus the existing implicit-any errors at `server/api/contracts.ts` lines 233, 238, 248, and 253; no task-specific error was reported.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated staging test skipped because the R2 profile variables and `R2_STAGING_SMOKE=1` were absent.
- `npx -y react-doctor@latest . --verbose --diff` — exit 1 because the sandbox could not resolve `registry.npmjs.org` (`ENOTFOUND`); no package was installed and no React Doctor diagnostic was produced.
- `git diff --check` — exit 0.
- Browser verification was not rerun: the immediately preceding task's route attempt is blocked by the same missing docs/oRPC runtime modules, so owner runtime authorization cannot be exercised until that pre-existing dependency baseline is repaired.
- Task `5.5` is verified complete with no task-specific blocker. OpenSpec status is now 39/79 complete with 40 tasks remaining.
- Remaining tasks: `5.6` through `10.7` (`40` tasks).
- Next step: re-read all iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `5.6`.

## Task 5.6 checkpoint

- Role: worker; exact unit/task `5.6`; session/thread `01a01edb-21a6-7742-83d7-e94dc8b30a10`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Changed files for this unit: `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Reused the existing generated reader sidebar action slot for Copy public link, Copy edit link, local Forget, and owner-only Delete project controls. Public links contain only the encoded project path; edit links put the validated capability in `#edit=<token>` and never in the path or query.
- Valid edit fragments are imported only after a successful public projection, stored in the versioned recent-project list, and removed synchronously with `history.replaceState` before the public request. Invalid edit fragments are not stored. Owner authorization rechecks the still-present matching local capability before adopting a delayed response, so Forget cannot be undone by an in-flight request.
- Local Forget removes browser state and downgrades the reader to public without a cloud call. Delete uses native confirmation, sends the existing revision-checked bearer mutation, and removes the local entry plus shows the safe deleted state only after a matching successful response.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0; 18 passed, 78 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 10 passed, 155 assertions.
- Standalone strict TypeScript for `orpc-client.ts`, `upload-session.ts`, `public-project-route.ts`, and `public-project-route.spec.ts` — exit 0.
- Standalone strict JSX TypeScript for the changed project client/page/reader files — exit 2 only for the known duplicate React `Ref` errors in `packages/ui/src/components/button-group.tsx`, `empty.tsx`, `field.tsx`, `kbd.tsx`, and `skeleton.tsx`; no `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/generated-docs-experience.tsx` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 only for the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors at `server/api/contracts.ts(233,56)`, `(238,56)`, `(248,18)`, and `(253,52)`; no task-specific error was reported.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because the R2 profile variables and `R2_STAGING_SMOKE=1` were absent.
- `git diff --check` — exit 0.
- Browser verification was unavailable: `bun run --filter @specemit/docs dev` exited 1 before startup with `listen EPERM: operation not permitted 0.0.0.0:3001`; `agent-browser close` could not access its non-writable sandbox socket directory, and no browser/server process was left running. The preceding task's known missing oRPC/docs runtime dependency baseline remains recorded; React Doctor was not installed or rerun per task scope.
- Task `5.6` is verified complete with no task-specific blocker. OpenSpec status after marking this task is 40/79 complete with 39 tasks remaining.
- Remaining tasks: `5.7` through `10.7` (`39` tasks).
- Next step: re-read all three iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `5.7`.

## Task 5.7 checkpoint

- Role: worker; exact unit/task `5.7`; session/thread `01a01ee7-32a8-7e33-aa36-2ebd36647907`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-read `AGENTS.md`, the iterator/apply-change/ponytail skill instructions, all four OpenSpec context files, and the current `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md` after rerunning the OpenSpec status/instructions commands. The pre-edit status was 40/79 complete with task `5.7` next.
- Changed files for this unit: `apps/docs/app/page.tsx`, `apps/docs/app/components/landing/index.ts`, `apps/docs/app/components/landing/recent-projects.tsx`, `apps/docs/app/upload-demo/production-landing.tsx`, `apps/docs/app/upload-demo/recent-projects.ts`, `apps/docs/app/upload-demo/recent-projects.spec.ts`, `apps/docs/app/upload-demo/recent-projects-list.tsx`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Preserved the existing legacy remembered-docs landing section and cookie behavior. Added a separate durable-project landing section with accurate public-view, browser-only edit-capability, cleared-storage, and non-expiring-cloud copy.
- Added a client-side recent-project list that reads the versioned local-storage helper after mount, shows multiple remembered projects without automatic cleanup, and links through the existing encoded `projectPath`. Its row model omits `editToken`, so capability values are absent from rendered text and normal URL paths/queries.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts` — exit 0; 4 passed, 16 assertions, including encoded public-link projection without edit capability.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0; 19 passed, 80 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts` — exit 0.
- Standalone JSX strict check over `apps/docs/app/page.tsx`, `apps/docs/app/upload-demo/production-landing.tsx`, `apps/docs/app/upload-demo/recent-projects-list.tsx`, `apps/docs/app/components/landing/recent-projects.tsx`, and `apps/docs/app/components/landing/index.ts` — exit 2 only for the pre-existing duplicate React `Ref` type errors under `packages/ui/src/components/button-group.tsx`, `empty.tsx`, `field.tsx`, `kbd.tsx`, and `skeleton.tsx`; no `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi apps/docs/app/page.tsx apps/docs/app/upload-demo/production-landing.tsx apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/recent-projects-list.tsx apps/docs/app/components/landing/recent-projects.tsx apps/docs/app/components/landing/index.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 with exactly the known baseline diagnostics: missing `@orpc/server` at `server/api/contracts.ts(1,27)`, missing `@orpc/server/fetch` at `(2,28)`, implicit-any bindings at `(233,56)`, `(238,56)`, `(248,18)`, and `(253,52)`, missing `@supabase/supabase-js` at `docs-persistence-supabase.ts(1,37)` and `docs-storage-profile.ts(1,51)`, missing `json-schema-to-typescript` at `routes.ts(1,25)`, and missing `json-schema-to-zod` at `routes.ts(2,33)`; no task-specific diagnostic.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` are absent.
- `git diff --check` — exit 0.
- Browser verification attempt: `bun run --filter @specemit/docs dev` — exit 1 before startup with `listen EPERM: operation not permitted 0.0.0.0:3001`; no service was left running. React Doctor was not installed or run per task scope.
- Task `5.7` is verified complete; no task-specific blocker exists. OpenSpec status should now be 41/79 complete with 38 tasks remaining after the task mark.
- Remaining tasks: `5.8` through `10.7` (`38` tasks).
- Next step: reread all three iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `5.8`.

## Task 5.8 checkpoint

- Role: worker; exact unit/task `5.8`; session/thread `01a01eef-6f01-7371-a71a-a75509520796`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-ran `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` (both exit 0), then read every returned context file plus `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`. Pre-edit status was 41/79 complete with task `5.8` next.
- Changed files for this unit: `apps/docs/app/upload-demo/recent-projects.spec.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Extended the existing pure UI-state specs without adding a test framework or runtime code. Coverage now explicitly asserts public-only docs projection, authorized owner projection with SDK/API Reference data only after the matching response, valid fragment import/removal only after public success, invalid/missing capability fallback, multiple public recent-project links with no edit-token leakage, local Forget and confirmed Delete sequencing, and browser-storage clearing that does not delete the public projection.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0; 19 passed, 87 assertions.
- `bun test apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0; 22 passed, 99 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0.
- `bunx prettier --check --single-quote --no-semi apps/docs/app/upload-demo/recent-projects.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 2 with exactly the known baseline diagnostics: missing `@orpc/server` at `server/api/contracts.ts(1,27)`, missing `@orpc/server/fetch` at `(2,28)`, implicit-any bindings at `(233,56)`, `(238,56)`, `(248,18)`, and `(253,52)`, missing `@supabase/supabase-js` at `docs-persistence-supabase.ts(1,37)` and `docs-storage-profile.ts(1,51)`, missing `json-schema-to-typescript` at `routes.ts(1,25)`, and missing `json-schema-to-zod` at `routes.ts(2,33)`; no task-specific diagnostic after fixing the initial test-only indexed-access errors.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` are absent.
- `git diff --check` — exit 0.
- Browser verification attempt: `bun run --filter @specemit/docs dev` — exit 1 before startup with `listen EPERM: operation not permitted 0.0.0.0:3001`; no service was left running. React Doctor was not installed or run per task scope. No JSX files changed in this test-only unit.
- Task `5.8` is verified complete; no task-specific blocker exists. OpenSpec status should now be 42/79 complete with 37 tasks remaining after the task mark.
- Remaining tasks: `6.1` through `10.7` (`37` tasks).
- Next step: reread all three iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `6.1`.

## Task 6.1 checkpoint

- Role: worker; exact unit/task `6.1`; session/thread `01a01eef-6f01-7371-a71a-a75509520796`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-ran `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` before editing (both exit 0), then read all returned context files plus `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Changed files for this unit: `apps/docs/package.json`, `bun.lock`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`. No runtime or test framework dependency was added.
- Added exact `3.30.1` direct dependencies for `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/markdown`, and the approved safe-link extension `@tiptap/extension-link`. The lock adds only their required package graph plus the pre-existing `aws4fetch` entry; no direct collaboration, comments, image, table, or CMS package was added.
- `bun add --cwd apps/docs --exact @tiptap/react@3.30.1 @tiptap/pm@3.30.1 @tiptap/starter-kit@3.30.1 @tiptap/markdown@3.30.1 @tiptap/extension-link@3.30.1` — exit 0. Bun's first resolution rewrote unrelated lock entries; the lock was repaired to preserve the existing workspace resolutions and retain only the task graph.
- Direct package import/resolution boundary (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/markdown`, `@tiptap/extension-link`, and valid `@tiptap/pm/model` subpath) — exit 0. Manifest/lock assertion also confirmed exact versions and no forbidden direct package.
- Strict standalone TypeScript — not applicable because this unit changes only package metadata/lockfile; the package import-resolution check and full SDK/docs typechecks were run instead.
- `bunx prettier --check apps/docs/package.json` — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — first exit 2 with the known missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream implicit-any errors; the preceding install had also pruned undeclared legacy workspace links. After `bun install --no-save` and `bun add --cwd apps/docs --no-save` local-only hydration (no manifest or lock changes), the recheck exited 0. The known baseline was not fixed in source or manifests.
- `bun install --frozen-lockfile` — exit 1 with `lockfile had changes, but lockfile is frozen`, caused by the repository's pre-existing lock/package manifest mismatch for legacy workspace resolutions; no task-specific dependency resolution error remained after the bounded lock repair.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. The initial pre-hydration run failed only because the local node_modules lacked the known undeclared `zod` link; the safe gated rerun passed.
- Browser verification and React Doctor were not applicable to this dependency-only unit; no service was started.
- Task `6.1` is verified complete; no task-specific blocker exists. OpenSpec status is now 43/79 complete with 36 tasks remaining.
- Remaining tasks: `6.2` through `10.7` (`36` tasks).
- Next step: re-read all three iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `6.2`.

## Task 6.2 checkpoint

- Role: worker; exact unit/task `6.2`; session/thread `01a01ef5-c3db-71e1-b1b2-e7f701892e76`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-ran `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` (both exit 0), then read all four returned context files plus `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md` before editing. Pre-edit status was 43/79 complete with task `6.2` next.
- Changed files for this unit: `apps/docs/app/upload-demo/markdown-field-editor-core.ts`, `apps/docs/app/upload-demo/markdown-field-editor.tsx`, `apps/docs/app/upload-demo/markdown-field-editor.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added a reusable client field editor using the exact task 6.1 Tiptap packages and one constrained extension factory. The visual field supports paragraphs, emphasis, strong text, safe `http`/`https`/`mailto` links, inline code, fenced code blocks, blockquotes, and ordered/unordered lists through accessible formatting controls. It keeps Markdown as the boundary value and does not integrate with the generated reader or later save/provenance flows.
- Reused `validateProjectMarkdown` and `normalizeProjectMarkdown`, then validated the parsed Tiptap JSON allowlist and link attributes before returning canonical Markdown. Raw HTML, unsafe protocols, unsupported nodes/marks, images, tables, and executable/MDX-like input are rejected or sanitized by the existing/field boundary.
- `bun test apps/docs/app/upload-demo/markdown-field-editor.spec.ts` — initial exit 1 because Bun resolved the same-stem pure helper import to the JSX component; renamed the pure boundary to `markdown-field-editor-core.ts`. Final exit 0; 4 passed, 19 assertions.
- `bun test apps/docs/app/upload-demo/markdown-field-editor.spec.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0; 26 passed, 118 assertions.
- Standalone strict TypeScript over `markdown-field-editor-core.ts` and its spec — exit 0.
- Standalone strict JSX TypeScript over `markdown-field-editor.tsx` — initial exit 2 for the effect cleanup return type; fixed by using a block cleanup. Final exit 0.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/markdown-field-editor-core.ts apps/docs/app/upload-demo/markdown-field-editor.tsx apps/docs/app/upload-demo/markdown-field-editor.spec.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — initial task-local exit 2 only for eight `exactOptionalPropertyTypes` errors on optional toolbar active state at `app/upload-demo/markdown-field-editor.tsx(166,10)`, `(178,10)`, `(190,10)`, `(202,10)`, `(210,10)`, `(222,10)`, `(234,10)`, and `(246,10)`; widened that local prop type and final exit 0. The known pre-existing missing-module/implicit-any baseline was already locally hydrated by task 6.1's no-save check and was not changed in source or manifests.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `git diff --check` — exit 0.
- Browser verification was attempted through `bun run --filter @specemit/docs dev` and was unavailable before startup with `listen EPERM: operation not permitted 0.0.0.0:3001`; no service remained running. `react-doctor` is not installed, and it was not installed because network/package installation is out of scope.
- Task `6.2` is verified complete with no task-specific blocker. OpenSpec status after marking this task should be 44/79 complete with 35 tasks remaining.
- Remaining tasks: `6.3` through `10.7` (`35` tasks).
- Next step: re-read all three iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `6.3`.

## Task 6.3 checkpoint

- Role: worker; exact unit/task `6.3`; session/thread `01a01f0b-d07d-7e41-a231-87b891c10198`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-ran `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` (both exit 0), then read every returned context file plus `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md` before editing. Pre-edit status was 44/79 complete with task `6.3` next.
- Changed files for this unit: `apps/docs/app/upload-demo/editable-docs-controls-core.ts`, `apps/docs/app/upload-demo/editable-docs-controls.tsx`, `apps/docs/app/upload-demo/editable-docs-controls.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added a reusable native scalar boundary for title/summary, delegated rich description/parameter/request/response/developer prose fields to the constrained Markdown editor, and rendered Generated/Developer badges without adding dependencies or integrating the later View/Edit/save flow.
- Added a pure source-inspector projection that retains per-field provenance, groups fields by every source operation, marks an operation `mixed` when its fields differ, and groups source-less developer prose under a neutral `project` entry. Generated structure remains outside the editable control boundary.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts` — initial exit 0; 3 passed, 6 assertions.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/markdown-field-editor.spec.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0; 29 passed, 124 assertions.
- Standalone strict TypeScript over `editable-docs-controls-core.ts` and its spec — initial/final exit 0.
- Standalone strict JSX TypeScript over `editable-docs-controls.tsx`, its core, and the existing Markdown editor boundary — initial exit 2 only for a local imported type/component name collision; renamed the type import, final exit 0 with no diagnostics.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/editable-docs-controls-core.ts apps/docs/app/upload-demo/editable-docs-controls.tsx apps/docs/app/upload-demo/editable-docs-controls.spec.ts` — initial exit 1 for one core-file wrap; formatted and final exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency state; the historical pre-existing baseline remains the missing `@orpc/server`, `@orpc/server/fetch`, `@supabase/supabase-js`, `json-schema-to-typescript`, and `json-schema-to-zod` modules plus downstream `contracts.ts` implicit-any errors, and no source/manifest repair was made for it.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `git diff --check` — exit 0.
- Browser verification was not rerun because the docs server remains unavailable under the previously recorded `listen EPERM` sandbox restriction on `0.0.0.0:3001`; React Doctor is not installed and was not installed.
- Task `6.3` is verified complete with no task-specific blocker. OpenSpec status after marking this task is 45/79 complete with 34 tasks remaining.
- Remaining tasks: `6.4` through `10.7` (`34` tasks).
- Next step: re-read all three iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `6.4`.

## Task 6.4 checkpoint

- Role: worker; exact unit/task `6.4`; session/thread `01a01f21-84a6-7051-b94b-c3fa6000bd9b`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-ran `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` before editing (both exit 0), then read all returned context files plus `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Changed files for this unit: `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/editable-docs-controls-core.ts`, `apps/docs/app/upload-demo/editable-docs-controls.spec.ts`, `apps/docs/app/upload-demo/upload-session.ts`, `apps/docs/app/upload-demo/upload-session.spec.ts`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/server/api/contract/schemas.ts`, `apps/docs/server/api/contract/project-schemas.spec.ts`, `apps/docs/server/api/project-api.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added an owner-only editable-documentation projection from the resolved canonical project model. Public projections remain unchanged and public sessions do not receive editable nodes, source data, or capability data.
- Added a same-page View/Edit toggle. Edit mode mounts the task 6.3 scalar/Markdown controls, per-field badges, and source inspector; the existing rendered artifact is retained below an explicit `Generated structure · read-only` boundary, so method/path/schema/security/examples and generated SDK content remain visibly read-only.
- Kept mode and field drafts local to the view. Save/Cancel, dirty/before-unload, stale recovery, and add/move/delete behavior remain tasks 6.5–6.7.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-api.spec.ts` — exit 0; 34 passed, 262 assertions.
- Standalone strict TypeScript over the changed pure/core/schema/API boundaries — exit 0.
- Standalone strict JSX TypeScript over the changed reader/control/editor boundaries — exit 0.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/generated-docs-experience.tsx apps/docs/app/upload-demo/editable-docs-controls-core.ts apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/contract/schemas.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-api.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency state. The historical baseline remains the known missing oRPC/Supabase/schema-converter modules plus downstream `contracts.ts` implicit-any errors; no unrelated dependency repair was made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `git diff --check` — exit 0.
- Browser verification was not rerun because the docs server remains unavailable under the recorded `listen EPERM` restriction on `0.0.0.0:3001`; no service was started. React Doctor is not installed and was not installed.
- Task `6.4` is verified complete with no task-specific blocker. OpenSpec status after marking this task is 46/79 complete with 33 tasks remaining.
- Remaining tasks: `6.5` through `10.7` (`33` tasks).
- Next step: re-read all three iterator notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory Luna/max worker for task `6.5`.

## Task 6.5 checkpoint

- Role: worker; exact unit/task `6.5`; session/thread `01a01f32-a504-74b3-b192-d4095fb694f3`; model `gpt-5.6-luna`; reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-ran `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` (both exit 0), then read every returned context file plus `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md` before editing. Pre-edit status was 46/79 complete with task `6.5` next.
- Changed files for this unit: `apps/docs/app/upload-demo/editable-docs-controls-core.ts`, `apps/docs/app/upload-demo/editable-docs-controls.spec.ts`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added pure developer-prose draft operations with `page:<page>/custom:<stable-id>` IDs, native secure UUID creation, editing, deletion, insertion-point validation, and deterministic interleaving. Existing IDs survive moves because location is separate from identity.
- The selected-page Edit surface now supports Add developer prose, constrained native insertion points (start, after supported human-authored fields, or end of the selected page), rich Markdown editing, move selection, and Delete block. Generated structure remains outside the insertion-point list and read-only boundary; public sessions remain unchanged.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts` — exit 0; 5 passed, 19 assertions.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-api.spec.ts` — exit 0; 35 passed, 269 assertions.
- Standalone strict TypeScript over `editable-docs-controls-core.ts` and its spec — exit 0.
- Standalone strict JSX TypeScript over the changed reader/control/editor boundaries — exit 2 only for the known duplicate React `Ref` type errors under `packages/ui`; no diagnostic implicated the changed docs files.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/editable-docs-controls-core.ts apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/generated-docs-experience.tsx` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency state; the historical missing oRPC/Supabase/schema-converter modules and downstream `contracts.ts` implicit-any errors remain a known baseline, with no unrelated repair.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `git diff --check` — exit 0.
- Browser verification was not rerun because the docs server remains unavailable under the recorded `listen EPERM` restriction on `0.0.0.0:3001`; no service was started. React Doctor is not installed and was not installed.
- Task `6.5` is verified complete with no task-specific blocker. OpenSpec status after marking this task should be 47/79 complete with 32 tasks remaining.
- Remaining tasks: `6.6` through `10.7` (`32` tasks).
- Handoff: dispatched fresh same-directory worker `01a01f40-25af-7821-947f-61466cfc57e1` on host `local` with explicit `gpt-5.6-luna`/max settings, using the normal checkout and current working tree; one bounded snapshot confirmed it active and in progress.
- Next step: worker `01a01f40-25af-7821-947f-61466cfc57e1` handles task `6.6` only and chains task `6.7` when verified and unblocked.

## Task 6.6 checkpoint

- Role: worker; session/thread `01a01f40-25af-7821-947f-61466cfc57e1`; model `gpt-5.6-luna` (`luna`), reasoning `max`.
- Task: `6.6` only; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Task-specific files changed: `apps/docs/app/upload-demo/editable-docs-controls-core.ts`, `apps/docs/app/upload-demo/editable-docs-controls.spec.ts`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, and `openspec/changes/add-editable-generated-docs/tasks.md`.
- Added a pure selected-page draft model that reuses the task 6.5 field/prose state, emits sparse edit patches including stable developer-prose IDs and deletions, and detects dirty state including local insertion-point changes.
- Wired the existing `docs.projects.saveEdits` client/API to explicit Save and Cancel controls. The editor shows Synced, Unsaved changes, Saving, and Not synced states, installs native `beforeunload` protection only while dirty, renders typed server issue messages, and leaves the draft intact after validation, persistence, or request failures.
- Successful saves replace the owner/public project projections, refresh the local recent-project timestamp, and remount the selected-page editor from the committed revision. Stale-save reload/reapply behavior remains task `6.7`.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-api.spec.ts` — exit 0; 36 passed, 273 assertions.
- `bun test apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 4 passed, 1 credential/opt-in-gated R2 test skipped, 55 assertions.
- Standalone strict TypeScript over the draft core/spec/orpc client — exit 0.
- Standalone strict JSX check over the changed reader/control/editor/page boundaries — exit 2 only for the pre-existing duplicate React `Ref` errors under `packages/ui`; no changed docs-file diagnostics.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over all task-specific source/spec files — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency state; earlier missing oRPC/Supabase/schema-converter diagnostics remain the known historical baseline from prior units.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor was not installed (`command -v react-doctor` returned no path). Browser verification was not rerun because the docs server remains blocked by `listen EPERM` on `0.0.0.0:3001`; no service was started. `git diff --check` — exit 0.
- Task `6.6` is verified complete with no task-specific blocker. OpenSpec progress is now `48/79` complete with `31` remaining. Remaining tasks: `6.7` through `10.7`.
- Handoff: dispatched fresh same-directory worker `01a01f4e-9938-7731-b454-f819a2779180` on host `local` with explicit `gpt-5.6-luna`/`max` settings, normal checkout, and current working tree; one bounded `wait_threads` snapshot confirmed it active and in progress.
- Next step: worker `01a01f4e-9938-7731-b454-f819a2779180` handles task `6.7` only and chains task `6.8` when verified and unblocked.

## Task 6.7 checkpoint

- Role: worker; exact unit/task `6.7`; session/thread `01a01f4e-9938-7731-b454-f819a2779180`; model `gpt-5.6-luna` (`luna`); reasoning `max`; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Added stale-save recovery to the visual editor. A typed `project_revision_conflict` retains the rejected draft, identifies the newer revision, and offers explicit `Reload current` and `Reapply draft` actions. Reload uses the existing authorized `openOwner` read, replaces only the local owner projection/session, and never writes the cloud revision. Reapply overlays only the rejected sparse field edits plus local prose block state onto the newly loaded page and leaves the result dirty for a separate explicit Save.
- Preserved the selected docs page and Edit mode while replacing a project session. Owner reloads now adopt the authenticated owner projection's current public revision and refresh recent-project metadata. Insertion-point persistence remains out of scope.
- Changed for this unit: `apps/docs/app/upload-demo/editable-docs-controls-core.ts`, `apps/docs/app/upload-demo/editable-docs-controls.spec.ts`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/public-project-page.tsx`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/app/upload-demo/upload-session.ts`, and this change's task/decision/blocker notes.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 39 passed, 287 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/editable-docs-controls-core.ts apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0.
- Standalone strict JSX over the changed docs components — exit 2 only for the known duplicate React `Ref` type diagnostics under `packages/ui`; no changed docs-file diagnostics were reported.
- `bunx prettier --check --single-quote --no-semi apps/docs/app/upload-demo/editable-docs-controls-core.ts apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/upload-session.ts apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/generated-docs-experience.tsx` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the locally hydrated dependency tree.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `git diff --check` — exit 0.
- React Doctor is not installed; browser verification was not attempted because the known docs-server `listen EPERM` restriction remains and no service was started.
- Task `6.7` is verified complete; no task-specific blocker exists. Overall progress is `49/79` complete with `30` remaining: `6.8`, `7.1`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Handoff: after the required note/status refresh, dispatched fresh same-directory worker `01a01f8f-f1a3-7b70-82c7-b549fb37bdc1` on host `local` via a same-directory fork, with explicit `gpt-5.6-luna`/`max` settings and the current working tree. One bounded `wait_threads` snapshot confirmed task `6.8` active and in progress.
- Next step: worker `01a01f8f-f1a3-7b70-82c7-b549fb37bdc1` handles task `6.8` only and chains task `7.1` when verified and unblocked.

## Task 6.8 checkpoint

- Role: worker; exact unit/task `6.8`; session/thread `01a01f8f-f1a3-7b70-82c7-b549fb37bdc1`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/editable-docs-controls-core.ts`, `apps/docs/app/upload-demo/editable-docs-controls.spec.ts`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/server/api/project-api.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added focused UI/client-state coverage for editable fields versus generated structure, Generated/Developer provenance, stable custom prose IDs and insertion metadata, cancel-to-synced behavior, failed-save draft retention/Not synced state, successful saved projection provenance, selected-page preservation during reload, stale recovery action labels, newer-revision authority, and public-only docs access. Kept the existing pure Bun test style; no renderer or dependency was added.
- `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 45 passed, 358 assertions.
- Standalone strict TypeScript over the changed editor core/spec, route/session seams, and project API/spec — exit 0.
- Standalone strict JSX TypeScript over `generated-docs-experience.tsx`, `editable-docs-controls.tsx`, and `markdown-field-editor.tsx` — exit 2 only for the pre-existing duplicate React `Ref` diagnostics under `packages/ui`; no changed docs-file diagnostics.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over changed task source/spec files — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter diagnostics remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is not installed (`command -v react-doctor` returned no path). Browser verification was not feasible because the known docs-server `listen EPERM` restriction on `0.0.0.0:3001` remains; no service was started.
- Task `6.8` is verified complete with no task-specific blocker. OpenSpec progress is now `50/79` complete with `29` remaining: `7.1`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: after the required note/status refresh, dispatch fresh same-directory worker task `7.1` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.1 checkpoint

- Role: worker; exact unit/task `7.1`; session/thread `01a01f9f-2c9b-7f83-90e5-b9ec3bfbf660`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/orpc-client.spec.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Added an owner-only native file picker in the existing project sidebar action seam. It reuses the existing JSON/YAML extension and 50 MiB checks, keeps the current reader/session untouched while file text is read and `prepareReplacement` validates/generates, and renders typed replacement failures without replacing the visible project.
- Added the authenticated `prepareDocsProjectReplacement` client wrapper. Replacement input is built from the displayed `publicView.revision`; a committed response replaces the owner session while preserving its selected docs page, and a conflict response records the pending owner draft while deliberately keeping the current public/session projection visible. No conflict workspace or later 7.2 summary was implemented.
- `bun test apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 41 passed, 334 assertions.
- Standalone strict TypeScript over `orpc-client.ts`, `orpc-client.spec.ts`, `public-project-route.ts`, `public-project-route.spec.ts`, `upload-session.ts`, and `upload-session.spec.ts` — exit 0.
- Standalone strict JSX TypeScript over the changed project page/reader/editor boundaries — exit 2 only for the known pre-existing duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the changed task source/spec files — exit 0; `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter diagnostics and downstream `contracts.ts` implicit-any errors remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` returned no path). Browser verification was attempted but the docs server exited before startup with `listen EPERM: operation not permitted 0.0.0.0:3001`; no service was left running.
- Task `7.1` is verified complete with no task-specific blocker. OpenSpec progress is now `51/79` complete with `28` remaining: `7.2`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: after the required note/status refresh, dispatch fresh same-directory worker task `7.2` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.2 checkpoint

- Role: worker; exact unit/task `7.2`; session/thread `01a01fad-e974-7580-b758-85b1dd31f666`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/public-project-page.tsx`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Reused the existing committed `prepareReplacement` response and automatic merge decisions. Added a pure route summary helper that classifies incoming nodes as added, updated, or preserved against the current owner projection, retains developer/current decisions as preserved, and counts automatic removals. The owner-only existing sidebar action now shows a compact live `Added · Updated · Preserved · Removed` summary only after a conflict-free commit; failed, staged-conflict, and public-only paths remain unchanged.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 42 passed, 335 assertions.
- Standalone strict TypeScript over the changed route/spec, replacement client/spec, and upload session/spec — exit 0.
- Standalone strict JSX TypeScript over the changed project page/reader/editor boundaries — exit 2 only for the known pre-existing duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the changed route/spec/page files — exit 0; `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter diagnostics and downstream `contracts.ts` implicit-any errors remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` returned no path). Browser verification was not rerun because the known docs-server `listen EPERM` restriction on `0.0.0.0:3001` remains; no service was started.
- Task `7.2` is verified complete with no task-specific blocker. OpenSpec progress is now `52/79` complete with `27` remaining: `7.3`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: after the required note/status refresh, dispatch a fresh same-directory worker for task `7.3` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.3 checkpoint

- Role: worker; exact unit/task `7.3`; session/thread `01a01fb6-1266-7902-9fbe-535bae41aa17`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added an owner-only, read-only two-column conflict workspace from the existing pending merge projection. It shows current/incoming Markdown values, Generated/Developer provenance, semantic change badges, conflict type, unresolved count, and roving keyboard navigation with ArrowUp/ArrowDown/Home/End. It explicitly keeps the current project published at the displayed revision and leaves all conflict choices/finalization to later tasks.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 43 passed, 346 assertions.
- Standalone strict TypeScript over the conflict route/spec — exit 0. Standalone strict JSX over the changed project page/reader files — exit 0. The first docs typecheck exposed only strict indexed-access diagnostics in the new workspace/test and was fixed before the final rerun; no task-specific diagnostics remain.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/generated-docs-experience.tsx` — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree.
- Standalone strict TypeScript over the changed server/editor source and specs — exit 0. Standalone strict JSX TypeScript over the changed reader/editor/page source and renderer spec — exit 2 only for the established duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is not installed (`command -v react-doctor` returned no path). Browser verification remains infeasible because the docs server cannot bind `0.0.0.0:3001` (`listen EPERM`); no service was started. No task-specific blocker remains.
- Task `7.3` is verified complete. OpenSpec progress is now `53/79` complete with `26` remaining: `7.4`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: after the required note/status refresh, dispatch fresh same-directory worker task `7.4` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.4 checkpoint

- Role: worker; exact unit/task `7.4`; session/thread `01a01fc2-1e66-7140-b824-beae3eccbcec`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added owner-only per-conflict choices to the existing pending-merge workspace. Changed values offer `Keep current` and `Use incoming`; removed operations offer `Keep current` and `Delete`. Native buttons expose `aria-pressed` state, and selections remain in local workspace state keyed by conflict ID. The current reader/session and public revision remain authoritative; no resolution is submitted or persisted.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 43 passed, 352 assertions.
- Standalone strict TypeScript over `public-project-route.ts` and its spec — exit 0. Standalone strict JSX TypeScript over `public-project-page.tsx` and `generated-docs-experience.tsx` — exit 0.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/generated-docs-experience.tsx` — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter diagnostics and downstream `contracts.ts` implicit-any errors remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` returned no path). Browser verification remains infeasible because the docs server cannot bind `0.0.0.0:3001` (`listen EPERM`); no service was started. No task-specific blocker remains.
- Task `7.4` is verified complete. OpenSpec progress is now `54/79` complete with `25` remaining: `7.5`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: after the required note/status refresh, dispatch fresh same-directory worker task `7.5` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.5 checkpoint

- Role: worker; exact unit/task `7.5`; session/thread `01a01fca-684f-7b60-9a45-b7f19c96a11e`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added owner-only Custom edit to non-deletion conflicts. The existing constrained `MarkdownFieldEditor` stores `{ action: 'custom-edit', markdown }` in the existing local resolution map by conflict ID, shows a Developer provenance badge, and replaces the custom draft when another per-conflict choice is selected. Operation deletions remain Keep current/Delete. No API request, finalization, pending-draft mutation, current reader/session replacement, or public revision change was added.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/app/upload-demo/markdown-field-editor.spec.ts` — initial exit 1 from a test-only expectation that omitted the asserted deletion choice; corrected and final exit 0; 27 passed, 138 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 18 passed, 235 assertions.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/markdown-field-editor-core.ts apps/docs/app/upload-demo/markdown-field-editor.spec.ts` — exit 0.
- Standalone strict JSX TypeScript over `public-project-page.tsx`, `generated-docs-experience.tsx`, `editable-docs-controls.tsx`, and `markdown-field-editor.tsx` — exit 2 only for the known duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/markdown-field-editor.tsx` — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter and downstream `contracts.ts` implicit-any diagnostics remain the known baseline, with no unrelated repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` returned no path). Browser verification was not attempted because the known docs-server `listen EPERM` restriction on `0.0.0.0:3001` remains; no service was started.
- Task `7.5` is verified complete with no task-specific blocker. OpenSpec progress is now `55/79` complete with `24` remaining: `7.6`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: after the required note/status refresh, dispatch a fresh same-directory worker for task `7.6` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.6 checkpoint

- Role: worker; exact unit/task `7.6`; session/thread `01a01fd1-f00a-71e2-b9da-0a30659c6edb`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added owner-only confirmed `Use incoming for all conflicts` and `Keep current for all conflicts` actions to the existing conflict workspace. The pure local helper fills only unresolved conflicts, preserves existing per-conflict/custom choices, maps incoming operation deletions to `delete`, and leaves automatic non-conflicting decisions untouched.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/app/upload-demo/markdown-field-editor.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 49 passed, 391 assertions across 9 files.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0.
- Standalone strict JSX TypeScript over `public-project-page.tsx`, `generated-docs-experience.tsx`, `editable-docs-controls.tsx`, and `markdown-field-editor.tsx` — exit 2 only for the known duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx` — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter and downstream `contracts.ts` implicit-any diagnostics remain the known baseline from earlier units, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` returned no path). Browser verification was not attempted because the known docs-server `listen EPERM` restriction on `0.0.0.0:3001` remains; no service was started.
- Task `7.6` is verified complete with no task-specific blocker. OpenSpec progress is now `56/79` complete with `23` remaining: `7.7`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: re-read all change notes and rerun OpenSpec status/instructions, then dispatch a fresh same-directory worker for task `7.7` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.7 checkpoint

- Role: worker; exact unit/task `7.7`; session/thread `01a01fdb-1a44-7f03-bee7-db3afdcc5778`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved all prior uncommitted work. Changed for this unit: `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/orpc-client.spec.ts`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added exact conflict-map validation for one resolution per staged conflict, supported conflict-kind actions, and custom-edit shape. The owner-only workspace disables Submit until that map is complete, sends the pending merge base revision, merge ID, and complete map through one `finalizeReplacement` client call, and displays typed failure issues without replacing the current reader/session or clearing local choices. Successful finalization reuses the existing committed-project projection path.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts` — exit 0; 23 passed, 120 assertions.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/markdown-field-editor.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 47 passed, 387 assertions across 8 files. Existing API coverage includes incomplete finalization and failed-storage retention of the old head.
- Standalone strict TypeScript over the changed route/spec and oRPC client/spec — exit 0.
- Standalone strict JSX TypeScript over `public-project-page.tsx`, `generated-docs-experience.tsx`, `editable-docs-controls.tsx`, and `markdown-field-editor.tsx` — exit 2 only for the known duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/app/upload-demo/public-project-route.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/public-project-page.tsx apps/docs/app/upload-demo/orpc-client.ts apps/docs/app/upload-demo/orpc-client.spec.ts` — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter and downstream `contracts.ts` implicit-any diagnostics remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` returned no path). Browser verification was not attempted because the known docs-server `listen EPERM` restriction on `0.0.0.0:3001` remains; no service was started.
- Task `7.7` is verified complete with no task-specific blocker. OpenSpec progress is now `57/79` complete with `22` remaining: `7.8`–`7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Handoff: dispatched fresh same-directory worker `01a01fe7-38b5-7d71-82d3-509cf1224071` on host `local` with explicit `gpt-5.6-luna`/`max` settings; bounded snapshot confirms it is active.
- Next step: worker `01a01fe7-38b5-7d71-82d3-509cf1224071` handles task `7.8` only.

## Task 7.8 checkpoint

- Role: worker; exact unit/task `7.8`; session/thread `01a01fe7-38b5-7d71-82d3-509cf1224071`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Re-ran `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` (both exit 0; pre-edit progress 57/79), then read every returned context file plus `AGENTS.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md` before editing.
- Changed for this unit: `apps/docs/server/api/project-orchestration.ts`, `apps/docs/server/api/project-orchestration.spec.ts`, `apps/docs/server/api/project-api.ts`, `apps/docs/server/api/project-api.spec.ts`, `apps/docs/app/upload-demo/public-project-route.ts`, `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/app/upload-demo/public-project-page.tsx`, `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, `openspec/changes/add-editable-generated-docs/DECISIONS.md`, and `openspec/changes/add-editable-generated-docs/BLOCKERS.md`.
- Invalidated a staged merge whenever a newer save or conflict-free replacement advances the head. Public/owner reads now omit only a stale pending key while retaining the committed revision, and finalization reads the immutable draft directly so a stale head still returns typed `project_revision_conflict`.
- Added owner-only stale-finalization recovery: typed stale failures retain local resolution choices and expose an explicit Reload current project action. Valid pending merges remain in the owner projection after a fresh owner open/reload; public projections never include pending merge data.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0; 23 passed, 120 assertions, including valid pending-merge resume and typed stale-finalization classification.
- `bun test apps/docs/app/upload-demo/orpc-client.spec.ts` — exit 0; 2 passed, 6 assertions.
- `bun test apps/docs/server/api/project-api.spec.ts` — exit 0; 11 passed, 175 assertions, including newer public/owner revision visibility and stale finalization retention.
- `bun test apps/docs/server/api/project-orchestration.spec.ts` — exit 0; 1 passed, 25 assertions, including stale-key read projection and strict resume rejection.
- `bun test apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 3 passed, 32 assertions.
- Standalone strict TypeScript over the changed server and route/spec boundaries — exit 0. Standalone strict JSX TypeScript over the changed reader/page boundaries — exit 2 only for the pre-existing duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over all changed task source/spec files — exit 0.
- `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter and downstream `contracts.ts` implicit-any diagnostics remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` exit 1; no path). Browser verification was not attempted because the known docs-server bind restriction (`listen EPERM` on `0.0.0.0:3001`) remains; no service was started.
- Task `7.8` is verified complete with no task-specific blocker. OpenSpec progress after marking is `58/79` complete with `21` remaining: `7.9`, `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: re-read all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `7.9` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 7.9 checkpoint

- Role: worker; exact unit/task `7.9`; session/thread `01a01ff5-f6e2-7811-b12b-ae4251d0f775`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/app/upload-demo/public-project-route.spec.ts`, `apps/docs/server/api/project-api.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`. No production behavior or dependency was added.
- Extended the existing pure conflict-workspace state coverage to explicitly exercise value/identity Keep current, Use incoming, and Custom edit choices, operation Keep current/Delete choices, both bulk mappings (including deletion mapping and preservation of prior choices), custom-edit validation, and incomplete resolution rejection.
- Added API integration matrix coverage for Keep current, Use incoming, and Custom edit. Each scenario stages a conflict, finalizes exactly one complete map, asserts the resolved Markdown/provenance, one new revision, cleared pending merge, matching public read, and synchronized public artifact content. Existing tests cover operation Delete, owner reload/resume, incomplete submission, stale head rejection, and failed storage commit.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts` — exit 0; 23 passed, 124 assertions.
- `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/markdown-field-editor.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts` — exit 0; 53 passed, 461 assertions across 8 files.
- Standalone strict TypeScript over `public-project-route.ts`, its spec, `project-api.ts`, its spec, `project-orchestration.ts`, and its spec — exit 0.
- Standalone strict JSX TypeScript over `public-project-page.tsx`, `generated-docs-experience.tsx`, `editable-docs-controls.tsx`, and `markdown-field-editor.tsx` — exit 2 only for the known duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the affected route/page/client/API/orchestration files — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter and downstream `contracts.ts` implicit-any diagnostics remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` exit 1; no path). Browser verification was not attempted because the known docs-server bind restriction (`listen EPERM` on `0.0.0.0:3001`) remains; no service was started.
- Task `7.9` is verified complete with no task-specific blocker. OpenSpec progress after marking is `59/79` complete with `20` remaining: `8.1`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: re-read all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `8.1` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.
- Handoff: dispatched fresh same-directory worker `01a01ff5-f6e2-7811-b12b-ae4251d0f775` on host `local` with explicit `gpt-5.6-luna`/`max` settings; bounded snapshot reports it active.
- Next step: worker `01a01ff5-f6e2-7811-b12b-ae4251d0f775` handles task `7.9` only.
- Handoff: dispatched fresh same-directory worker `01a01ffd-4eb7-7a23-b569-ae7280294d82` on host `local` with explicit `gpt-5.6-luna`/`max` settings for task `8.1`; bounded snapshot reports it active.
- Next step: worker `01a01ffd-4eb7-7a23-b569-ae7280294d82` handles task `8.1` only.

## Task 8.1 checkpoint

- Role: worker; exact unit/task `8.1`; session/thread `01a01ffd-4eb7-7a23-b569-ae7280294d82`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. The legacy implementation required no compatibility fix. Changed for this unit: `apps/docs/server/api/legacy-transition.spec.ts` and this change's `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`.
- Added one end-to-end regression over the existing `/[doc-id]` path helper, remembered cookie serializer/parser/removal, legacy `openSaved` and `deleteSaved` RPC procedures, and local docs persistence. It proves an unexpired record reopens with its original expiry, deletes through the existing path, stays tombstoned on reopen, and is removed from the remembered cookie only after deletion.
- `bun test apps/docs/server/api/legacy-transition.spec.ts` — exit 0; 1 passed, 10 assertions.
- `bun test apps/docs/server/api/legacy-transition.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/server/api/project-api.spec.ts` — exit 0; 22 passed, 258 assertions across 4 files.
- `bun test apps/docs/server/api/legacy-transition.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/recent-projects.spec.ts` — exit 0; 34 passed, 359 assertions across 10 files.
- Standalone strict TypeScript over `apps/docs/server/api/legacy-transition.spec.ts` — exit 0. No JSX source changed in this unit, so no standalone JSX check was required.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line apps/docs/server/api/legacy-transition.spec.ts` — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter and downstream `contracts.ts` implicit-any diagnostics remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- React Doctor is unavailable (`command -v react-doctor` exit 1; no path). Browser verification was not attempted because the known docs-server bind restriction (`listen EPERM` on `0.0.0.0:3001`) remains; no service was started.
- Task `8.1` is verified complete with no task-specific blocker. OpenSpec progress after marking is `60/79` complete with `19` remaining: `8.2`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: re-read all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `8.2` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.
- Handoff: dispatched fresh same-directory worker `01a02006-cd35-7140-9697-6da844a3baa7` on host `local` with explicit `gpt-5.6-luna`/`max` settings; one bounded snapshot reports it active.
- Next step: worker `01a02006-cd35-7140-9697-6da844a3baa7` handles task `8.2` only.

## Task 8.2 checkpoint

- Role: worker; exact unit/task `8.2`; session/thread `01a02006-cd35-7140-9697-6da844a3baa7`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/orpc-client.spec.ts`, `apps/docs/app/upload-demo/saved-generated-docs-page.tsx`, `apps/docs/app/upload-demo/upload-session.ts`, `apps/docs/app/upload-demo/upload-session.spec.ts`, `apps/docs/server/api/legacy-transition.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`. `BLOCKERS.md` was unchanged because no task-specific blocker exists.
- Reused the existing authorized `importLegacyProject` RPC/API path. The legacy saved-doc page now shows an owner-held Copy to project action only after a valid `openSaved` response; the pure session helper requires a non-null opened reference and explicit confirmation, and successful project activation stores the new edit capability in recent-project local storage and navigates to `/projects/[project-id]`. No legacy cookie or legacy record mutation occurs during copy.
- Added client delegation and end-to-end route/API regression coverage. The regression compares copied owner artifacts/reference data with the opened legacy content, confirms the new project remains publicly readable, confirms the legacy expiry remains unchanged, and then confirms the original delete/tombstone behavior still works.
- `bun test apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/server/api/legacy-transition.spec.ts` — exit 0; 10 passed, 50 assertions.
- `bun test apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/server/api/legacy-transition.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 63 passed, 511 assertions across 12 files.
- Standalone strict TypeScript with `--types bun-types` over `orpc-client.ts`, `orpc-client.spec.ts`, `upload-session.ts`, `upload-session.spec.ts`, and `legacy-transition.spec.ts` — exit 0. Standalone strict JSX TypeScript over `saved-generated-docs-page.tsx` — exit 2 only for the known duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported.
- `node_modules/.bin/prettier --check` over all six changed application/client/spec files — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the historical missing oRPC/Supabase/schema-converter and downstream `contracts.ts` implicit-any diagnostics remain the known baseline, with no dependency repair made.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- The first copy-boundary test used the contract metadata path `/import-legacy` and received the runtime handler's 404; the test was corrected to the existing oRPC `importLegacy` procedure path, with no production route/contract change. React Doctor is unavailable (`command -v react-doctor` returned no path). Browser verification remains infeasible because the docs server cannot bind `0.0.0.0:3001` (`listen EPERM`); no service was started.
- Task `8.2` is verified complete with no task-specific blocker. OpenSpec progress after marking is `61/79` complete with `18` remaining: `8.3`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: re-read all change notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory worker for task `8.3` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.
- Handoff: dispatched fresh same-directory worker `01a02014-48a7-7ff2-affd-f75eef5c2d3b` on host `local` with explicit `gpt-5.6-luna`/`max` settings; bounded snapshot reports it active.
- Next step: worker `01a02014-48a7-7ff2-affd-f75eef5c2d3b` handles task `8.3` only.

## Task 8.3 checkpoint

- Role: worker; exact unit/task `8.3`; session/thread `01a02014-48a7-7ff2-affd-f75eef5c2d3b`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/project-storage-profile.ts`, `apps/docs/server/api/project-storage-profile.spec.ts`, `apps/docs/server/api/contracts.ts`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added separate `PROJECT_STORAGE_PROFILE` configuration. `local-development` keeps the existing local project adapter; `r2` reuses the validated `R2_*` profile and constructs `R2ProjectPersistenceAdapter`. The default project adapter in `contracts.ts` now uses this factory, while the existing `DOCS_STORAGE_PROFILE` Supabase/local selector remains the legacy adapter path.
- Added focused coverage proving Supabase legacy selection and R2 project selection can coexist, local project fallback remains available, and missing R2 configuration fails without exposing secret values.
- `bun test apps/docs/server/api/project-storage-profile.spec.ts apps/docs/server/api/r2-storage-profile.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/legacy-transition.spec.ts apps/docs/server/api/project-request-boundary.spec.ts` — exit 0; 22 passed, 268 assertions across 5 files.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types apps/docs/server/api/project-storage-profile.ts apps/docs/server/api/project-storage-profile.spec.ts apps/docs/server/api/r2-storage-profile.ts` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0.
- `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree.
- Initial `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-storage-profile.ts apps/docs/server/api/project-storage-profile.spec.ts apps/docs/server/api/contracts.ts` — exit 1 on the new profile file; reformatted it, then the same check exited 0. `git diff --check` — exit 0.
- React Doctor is unavailable (`command -v react-doctor` exit 1). No browser or docs service was started because this unit changes only server storage configuration and tests.
- Task `8.3` is verified complete with no task-specific blocker. OpenSpec progress is now `62/79` complete with `17` remaining: `8.4`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: re-read all change notes, rerun OpenSpec status/instructions, then dispatch a fresh same-directory worker for task `8.4` with explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 8.4 checkpoint

- Role: worker; exact unit/task `8.4`; session/thread `01a02014-48a7-7ff2-affd-f75eef5c2d3b`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/contracts.ts`, `apps/docs/server/api/project-api.ts`, `apps/docs/server/api/project-storage-profile.ts`, `apps/docs/server/api/project-storage-profile.spec.ts`, `apps/docs/server/api/project-rollout.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added the independent `PROJECT_ROLLOUT_ENABLED` switch. It defaults on and recognizes explicit off values (`0`, `false`, `off`, `disabled`). The resolved setting flows through `UploadDocsOrpcRouterOptions` and is enforced in the shared project API before create generation or any mutation authorization/storage work.
- Disabled create, save-edits, prepare-replacement, finalize-replacement, and delete return the safe typed `project_rollout_disabled` failure. Public reads and authorized owner reads remain available. Explicit `importLegacy` remains enabled and creates an independent project while leaving the legacy record unchanged.
- `bun test apps/docs/server/api/project-rollout.spec.ts apps/docs/server/api/project-storage-profile.spec.ts apps/docs/server/api/r2-storage-profile.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/legacy-transition.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 28 passed, 325 assertions across 7 files.
- `bun test apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts` — exit 0; 4 passed, 47 assertions across 2 files.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- Standalone strict TypeScript over the affected server source/spec boundaries — initial exit 2 only because the new RPC test did not narrow its optional response; added the explicit matched-response guard and reran with exit 0.
- Initial `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the affected files — exit 1 on the new/changed profile and rollout specs; reformatted those files, then the final Prettier check — exit 0. Final `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree; the previously recorded missing-module baseline did not reproduce in this run, and no dependency changes were made.
- `command -v react-doctor` — exit 1; React Doctor is unavailable. No JSX changed in this server-only unit, no browser/service was started, and no cleanup was needed.
- Task `8.4` is verified complete with no task-specific blocker. OpenSpec progress is expected to be `63/79` complete with `16` remaining: `8.5`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch task `8.5` in a fresh same-directory `gpt-5.6-luna`/`max` session and perform one bounded start snapshot.

## Task 8.5 checkpoint

- Role: worker; exact unit/task `8.5`; session/thread `01a02027-de5a-7c70-8dd0-43f6dc001aad`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/app/page.tsx`, `apps/docs/app/demos/page.tsx`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/upload-session.ts`, `apps/docs/server/api/contract/index.ts`, `apps/docs/server/api/contract/openapi.ts`, `apps/docs/server/api/contract/router.ts`, `apps/docs/server/api/contract/schemas.ts`, `apps/docs/server/api/contracts.ts`, `apps/docs/server/api/openapi-demos.ts`, `apps/docs/server/api/project-rollout.spec.ts`, `apps/docs/server/api/routes.ts`, `tests/helpers/next-docs-api-client.ts`, `tests/integration/next-api-runtime.test.ts`, `tests/integration/upload-docs-api.test.ts`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- With `PROJECT_ROLLOUT_ENABLED` enabled, `docs.generateFromUpload` and `docs.demos.process` now create the first durable project revision through the shared project API and never call the legacy docs adapter's create path. The production upload, demo, and generated-docs flows recognize project responses, remember the recent project, and navigate to `/projects/[project-id]` only after the committed first revision is returned. Explicitly disabled rollout keeps the legacy generation/cookie path for rollback fixtures.
- Kept the existing legacy `/{doc-id}` open/delete/cookie flow and explicit legacy import untouched. Legacy-shaped responses still activate the old generated session; the generated-docs upload page no longer generates a legacy record before creating a duplicate project.
- Extended the shared response contract/OpenAPI description to accept either the legacy generated-docs payload or the project creation payload, and narrowed the demo source fetch seam to the actual URL-only call shape so the new rollout regression typechecks without a cast.
- `bun test apps/docs/server/api/project-rollout.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/legacy-transition.spec.ts` — exit 0; 18 passed, 283 assertions across 3 files, including upload/demo routing with zero legacy create calls.
- `bun test tests/integration/upload-docs-validation.test.ts tests/integration/upload-docs-tree.test.ts tests/integration/upload-docs-api.test.ts tests/integration/upload-docs-preview.test.ts` — exit 0; 21 passed, 309 assertions across 4 files.
- `bun test tests/integration/demo-openapi-api.test.ts tests/integration/next-api-runtime.test.ts` — exit 0; 9 passed, 240 assertions across 2 files.
- `bun test apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts` — exit 0; 8 passed, 25 assertions across 2 files.
- `bunx tsc --noEmit --strict --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution Bundler --skipLibCheck --types bun-types` over the affected server source/spec boundaries — exit 0. `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree.
- Standalone strict JSX TypeScript over the affected app/server entry points — exit 2 only for the established duplicate React `Ref` diagnostics under `packages/ui`; no changed `apps/docs` diagnostic was reported. `bunx prettier --check --single-quote --no-semi` over all task files — exit 0. `git diff --check` — exit 0.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. React Doctor is unavailable (`command -v react-doctor` exit 1); no browser/service was started.
- Broader baseline checks remain unchanged: `tests/contracts/contract-router.test.ts` plus `tests/contracts/upload-docs-contract.test.ts` report 15 passed/2 stale expected-key failures because the current worktree already exports `docs.projects`; `tests/ui/demo-openapi-reference-ui.test.ts` reports 2 passed/2 stale landing-source failures because the current base already delegates the hero to `@specemit/ui/hero-section-1`. Neither failure implicates task 8.5 code.
- Task `8.5` is verified complete with no task-specific blocker. OpenSpec progress after marking is expected to be `64/79` complete with `15` remaining: `8.6`–`8.7`, `9.1`–`9.6`, and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `8.6` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 8.6 checkpoint

- Role: worker; exact unit/task `8.6`; session/thread `01a0203a-5c87-7de1-868e-359e9ca9afc3`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `README.md` and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Added the canonical editable-project rollout runbook to `README.md`: one-window legacy transition, separate R2 project and Supabase legacy-read environment variables, private Standard-bucket policy, server-only bucket-scoped credentials, guarded R2 smoke command, enable/rollback steps, monitoring signals, and the separate post-30-day Supabase cleanup boundary. It explicitly states that rollback leaves schema-versioned R2 project data untouched.
- `openspec status --change add-editable-generated-docs --json` — exit 0; pre-edit progress `64/79`, schema `spec-driven`, repo-local root confirmed. `openspec instructions apply --change add-editable-generated-docs --json` — exit 0; task `8.6` was the next ready unit and returned the four expected context files.
- `bun test apps/docs/server/api/project-storage-profile.spec.ts apps/docs/server/api/project-rollout.spec.ts` — exit 0; 6 passed, 50 assertions across 2 files.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `rg -n` coverage check for the required transition, R2 variables/policy, rollout, monitoring, and cleanup terms in `README.md` — exit 0. `git diff --check` — exit 0.
- `bunx prettier --check --single-quote --no-semi README.md` — exit 1 because the repository README is not Prettier-clean; the same check against `git show HEAD:README.md` also exits 1, so this is a pre-existing documentation-format baseline and no whole-file reformat was introduced.
- No runtime, React, browser, or service changes were made; SDK/docs typechecks and React Doctor were not rerun for this documentation-only unit. No blocker exists. Remaining tasks after marking: `8.7`, `9.1`–`9.6`, and `10.1`–`10.7` (`14` tasks).
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `8.7` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 8.7 checkpoint

- Role: worker; exact unit/task `8.7`; session/thread `01a0203e-7d11-7f30-bae4-2ed8d247fdbe`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/app/upload-demo/upload-session.spec.ts`, `apps/docs/server/api/project-rollout.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`. No production behavior or dependency was added.
- Reused the existing legacy transition regressions for unexpired `/[doc-id]` reopen/delete, remembered-cookie lifecycle, explicit `confirm: true` import, independent project creation, and unchanged legacy expiry/tombstone behavior. Added project-flow assertions that upload/demo responses contain no legacy `rememberReference` or `recordId`, and a browser-state regression that stores a committed project in recent-project local storage, navigates to `/projects/project-1`, and leaves a seeded legacy cookie unchanged.
- The first focused run exposed only an invalid synthetic legacy token shorter than the existing 32-character cookie-schema minimum; the fixture was corrected and the rerun passed.
- `bun test apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-rollout.spec.ts apps/docs/server/api/legacy-transition.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts` — final exit 0; 13 passed, 98 assertions across 4 files.
- `bun test apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/server/api/legacy-transition.spec.ts apps/docs/server/api/project-rollout.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 66 passed, 559 assertions across 13 files.
- Standalone strict TypeScript over the changed session/recent-project/project-rollout boundaries — initial exit 2 for closure narrowing in the new test; changed the captured navigation value to an object property and reran with exit 0.
- `bunx prettier --check apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/legacy-transition.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts` — exit 0. `bunx prettier --check --single-quote --no-semi apps/docs/server/api/project-rollout.spec.ts` — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. `command -v react-doctor` — exit 1; React Doctor is unavailable. No browser or service run was needed for this focused regression unit.
- Task `8.7` is verified complete with no task-specific blocker. OpenSpec progress after marking is `66/79` complete with `13` remaining: `9.1`–`9.6` and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `9.1` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 9.1 checkpoint

- Role: worker; exact unit/task `9.1`; session/thread `01a02048-3e43-7a10-8896-cb82ab231ce0`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/project-validation.ts`, `apps/docs/server/api/project-validation.spec.ts`, `apps/docs/server/api/project-merge.ts`, `apps/docs/server/api/project-merge.spec.ts`, `apps/docs/server/api/project-orchestration.ts`, `apps/docs/server/api/project-orchestration.spec.ts`, `apps/docs/app/upload-demo/markdown-field-editor-core.ts`, `apps/docs/app/upload-demo/generated-docs-experience.tsx`, `apps/docs/app/upload-demo/generated-docs-experience.spec.tsx`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Reused the existing server Markdown boundary and constrained Tiptap schema. The server now rejects headings, task-list/strike/thematic-break/reference-link syntax, raw HTML, executable MDX expressions, images, unsupported link destinations, unsafe protocols, and malformed link attributes while continuing to allow the documented paragraph/emphasis/strong/link/code/blockquote/list subset and fenced code.
- Applied the same safe-protocol predicate to the editor and generated-docs renderer. The renderer renders only `http:`, `https:`, and `mailto:` external links with static safe `target`/`rel` attributes, keeps resolved project links internal, and renders unsafe/unresolved links and raw HTML as text without an executable element. Custom merge edits and stored revision overrides are validated before materialization/use.
- `bun test apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/app/upload-demo/markdown-field-editor.spec.ts apps/docs/app/upload-demo/generated-docs-experience.spec.tsx apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts` — exit 0; 66 passed, 530 assertions across 12 files.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree.
- `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the changed task source/spec files — exit 0. `git diff --check` — exit 0.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- `command -v react-doctor` — exit 1; React Doctor is unavailable. No browser or service was started because the focused renderer/server regressions did not require a live app; no cleanup was needed.
- Task `9.1` is verified complete with no task-specific blocker. OpenSpec progress after marking is `67/79` complete with `12` remaining: `9.2`–`9.6` and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `9.2` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 9.2 checkpoint

- Role: worker; exact unit/task `9.2`; session/thread `01a0205b-9b74-7c70-9e68-a2d8e8c90701`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/project-validation.ts`, `apps/docs/server/api/upload-docs.ts`, `apps/docs/server/api/project-persistence.ts`, `apps/docs/server/api/project-persistence-local.ts`, `apps/docs/server/api/project-persistence-local.spec.ts`, `apps/docs/server/api/project-persistence-r2.ts`, `apps/docs/server/api/project-persistence-r2.spec.ts`, `apps/docs/server/api/project-api.ts`, `apps/docs/server/api/project-api.spec.ts`, `apps/docs/server/api/project-orchestration.ts`, `apps/docs/server/api/project-orchestration.spec.ts`, `apps/docs/server/api/contract/openapi.ts`, `README.md`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Reused the existing `projectValidationLimits` registry and documented its UTF-8/count units. The shared values now cover the 50 MiB OpenAPI upload, 10 MiB SDK-preview threshold, 64 KiB Markdown value, 256 KiB edit patch, 100 patch nodes, 50 custom blocks per page, 10 MiB materialized documentation, and 64 MiB serialized private project object limits. OpenAPI request schemas use the shared upload cap instead of a duplicate literal.
- Added one typed `project_persistence_object_too_large` persistence failure and a shared JSON serializer. Local writes reject before directory/file mutation; R2 writes reject before the request; orchestration preflights all source, generation, revision, head, merge-draft, and tombstone candidates before the first write. The project API maps the storage failure to the safe typed `stored_object_too_large` validation issue without exposing object names, sizes, paths, or credentials.
- `bun test apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — exit 0; 30 passed, 337 assertions across 8 files.
- `bun test tests/integration/upload-docs-validation.test.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts apps/docs/server/api/project-rollout.spec.ts` — exit 0; 52 passed, 484 assertions across 13 files.
- Standalone strict TypeScript over the affected server source/spec boundaries — exit 0. `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the affected source/spec files — exit 0. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. `command -v react-doctor` — exit 1; React Doctor is unavailable. The README-only Prettier check remains exit 1 because the README is a pre-existing repository formatting baseline; no whole-file reformat was introduced. No browser or service was started because this unit's focused server/storage regressions did not require one.
- Task `9.2` is verified complete with no task-specific blocker. OpenSpec progress after marking is `68/79` complete with `11` remaining: `9.3`–`9.6` and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `9.3` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 9.3 checkpoint

- Role: worker; exact unit/task `9.3`; session/thread `01a0206c-c175-7443-8c41-d0a342bacdd4`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/project-api.ts`, `apps/docs/server/api/project-api.spec.ts`, `apps/docs/server/api/project-persistence-r2.ts`, `apps/docs/server/api/project-persistence-r2.spec.ts`, `apps/docs/server/api/r2-storage-profile.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- Kept the intentional one-time create/import edit-token response and fragment-only Copy edit link flow. Existing public/owner projections, normal public URLs, local recent-project state, Authorization headers, and client/server failure responses remain token-free; orchestration error messages are now generic before API projection, and validation issue messages/paths redact the active bearer token.
- Removed raw transport causes from typed R2 storage errors so credential-bearing lower-level failures cannot escape through error inspection, logs, or telemetry. R2 profile validation continues to expose only environment-variable names and generic policy messages.
- `bun test apps/docs/server/api/project-capability.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/r2-storage-profile.spec.ts apps/docs/server/api/project-storage-profile.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts apps/docs/server/api/project-rollout.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 68 passed, 525 assertions across 12 files.
- `bun test tests/integration/next-api-runtime.test.ts tests/integration/upload-docs-api.test.ts` — exit 0; 9 passed, 34 assertions across 2 files.
- Standalone strict TypeScript over the affected server source/spec boundaries — exit 0. `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the affected source/spec files — final exit 0 after formatting the project API spec. `git diff --check` — exit 0.
- `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0 in the current locally hydrated dependency tree.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. `command -v react-doctor` — exit 1; React Doctor is unavailable. `rg -n "console\\.|logger|telemetry" apps/docs/server/api apps/docs/app --glob '*.ts' --glob '*.tsx'` — exit 1 with no matches; there is no project logger or telemetry sink to change. No browser or service was started because this unit's focused URL/API/storage regressions did not require one.
- Task `9.3` is verified complete with no task-specific blocker. The post-marking `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` commands exited 0; apply instructions report `69/79` complete with `10` remaining: `9.4`–`9.6` and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `9.4` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 9.4 checkpoint

- Role: worker; exact unit/task `9.4`; session/thread `01a0207b-f249-70f3-b2a7-50735ace2fdd`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/project-persistence.ts`, `apps/docs/server/api/project-persistence-local.ts`, `apps/docs/server/api/project-persistence-local.spec.ts`, `apps/docs/server/api/project-persistence-r2.ts`, `apps/docs/server/api/project-persistence-r2.spec.ts`, `apps/docs/server/api/project-api.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`. `BLOCKERS.md` was unchanged because no task-specific blocker exists.
- Added a strict private storage envelope to every local/R2 head, source, generation, revision, and merge-draft write/read: envelope `schemaVersion: 1`, exact SHA-256 payload integrity, strict unknown-field rejection, inner domain-schema validation, and stored-object size checks. Unsupported, malformed, or tampered records become adapter-specific `project_persistence_corrupted` failures. Head readers/writers also require canonical current-revision and pending-merge keys.
- Kept corruption handling read-only. The project API maps adapter corruption to `project_corrupted`; public and owner reads now fail before materialization when the current revision envelope is tampered, and the regression confirms the corrupted file is unchanged with no repair write or partial projection.
- `openspec status --change add-editable-generated-docs --json` — exit 0; pre-edit progress `69/79`, schema `spec-driven`, repo-local root confirmed. `openspec instructions apply --change add-editable-generated-docs --json` — exit 0; task `9.4` was the next ready unit and returned the four context files.
- `bun test apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-api.spec.ts` — exit 0; 31 passed, 347 assertions across 6 files.
- Standalone strict TypeScript over the affected persistence/orchestration/API source/spec boundaries — exit 0. `bun run --filter @specemit/sdk-generator typecheck` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0.
- `bunx prettier --check --single-quote --no-semi` over the affected source/spec files — exit 0. `git diff --check` — exit 0. `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent.
- Initial R2 persistence test exit 1 because its mocked GET body was the pre-envelope raw head JSON; updated the fixture to use the shared serializer and reran successfully. Initial affected Prettier check exit 1 on five files; formatted only those files and reran successfully. React Doctor remains unavailable from the existing notes; no browser or service was needed for this server/storage unit.
- Task `9.4` is verified complete with no task-specific blocker. OpenSpec progress after marking is `70/79` complete with `9` remaining: `9.5`, `9.6`, and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `9.5` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 9.5 checkpoint

- Role: worker; exact unit/task `9.5`; session/thread `01a02087-f256-7bb2-bd5d-23e54e47f998`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/project-request-boundary.ts`, `apps/docs/server/api/project-request-boundary.spec.ts`, `apps/docs/server/api/routes.ts`, `README.md`, and this change's `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`. `BLOCKERS.md` was unchanged because no task-specific blocker exists.
- Documented deployment-edge abuse rules in the existing README runbook: unauthenticated creation is keyed by client IP across project creation/upload/demo paths at 5 requests per 60 seconds with a 10-minute block; protected mutation attempts are keyed by client IP plus validated project ID (or IP plus route fallback) at 20 requests per 5 minutes with a 15-minute block. Public reads are excluded, bearer tokens are never keys, and the edge returns `429` with `Retry-After` and no source/token/storage details.
- Added reusable project creation/rate-limit path classification and an optional host-provided rate-limit decision at the request boundary. A limited request returns the typed redacted `project_rate_limited` failure with `Cache-Control: no-store`, bounded `Retry-After`, project CORS headers, and no partial RPC handling. No process-local counter or dependency was added.
- `bun test apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts` — final exit 0; 8 passed, 47 assertions across 2 files. Coverage includes authenticated mutation and unauthenticated creation rate-limit decisions, public-read exclusion, redacted typed payloads, CORS, and retry headers.
- `bun test apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/project-api.spec.ts tests/integration/next-api-runtime.test.ts` — exit 0; 30 passed, 295 assertions across 4 files.
- Standalone strict TypeScript over the affected request-boundary/routes/contract source and specs — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0. Affected source/spec Prettier check — exit 0. `git diff --check` — exit 0.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. README-wide Prettier remains exit 1 on the pre-existing repository table baseline; the prior table formatting was preserved and the new section is formatted. SDK-generator typecheck was not repeated because this unit did not touch generator code; its prior task 9.4 result remains exit 0.
- React Doctor remains unavailable from the existing notes; no browser or service was started because this unit is edge/request-boundary and documentation work. No task-specific blocker exists.
- Task `9.5` is verified complete with no task-specific blocker. OpenSpec progress after marking is `71/79` complete with `8` remaining: `9.6` and `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `9.6` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 9.6 checkpoint

- Role: worker; exact unit/task `9.6`; session/thread `01a02090-854b-7553-890a-186f99dec580`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. Changed for this unit: `apps/docs/server/api/project-api.spec.ts`, `apps/docs/server/api/project-request-boundary.spec.ts`, `apps/docs/server/api/project-persistence-r2.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`. `BLOCKERS.md` was unchanged because no task-specific blocker exists.
- Added API regressions proving public projections contain no owner source/code fields, absent and guessed capabilities produce the same redacted `project_mutation_failed` response, and invalid capabilities do not change the persisted head. Added application-boundary regressions for raw HTML/unsafe-link edits and oversized edit patches before any public revision change, an oversized unauthenticated create upload through the oRPC `{ json: ... }` envelope, and malformed R2 payloads returning typed corruption without exposing source/generated-code content.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts` — exit 0; 30 passed, 348 assertions across 4 files.
- `bun test apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 45 passed, 458 assertions across 9 files.
- Standalone strict TypeScript over the affected project API, request-boundary/routes, validation, and R2 source/spec boundaries — final exit 0. `bunx prettier --check --single-quote --no-semi --single-attribute-per-line` over the changed source/spec files — exit 0. `git diff --check` — exit 0. `bun run --filter @specemit/docs typecheck` — exit 0.
- `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. `command -v react-doctor` — exit 1; React Doctor is unavailable. No browser or service was needed or started for these server/API/storage regressions. SDK-generator typecheck was not repeated because generator code was untouched and the prior task 9.4 result remains exit 0.
- Initial oversized-route assertion parsed the oRPC response envelope instead of its `json` payload and failed; corrected the regression and reran the focused suite successfully. Initial strict TypeScript found two missing `undefined` guards for test snapshots; added explicit persisted-head guards and reran successfully. No task-specific blocker remains.
- Task `9.6` is verified complete with no task-specific blocker. OpenSpec progress after marking is `72/79` complete with `7` remaining: `10.1`–`10.7`.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `10.1` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 10.1 checkpoint

- Role: worker; exact unit/task `10.1`; session/thread `01a0209b-3d6b-76d3-809f-ec8691f2d0fe`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. This verification-only unit changed `openspec/changes/add-editable-generated-docs/tasks.md`, `openspec/changes/add-editable-generated-docs/PROGRESS.md`, and `openspec/changes/add-editable-generated-docs/DECISIONS.md`; no production or test implementation files were changed. `BLOCKERS.md` was unchanged because no task-specific blocker exists.
- Generator documentation/materialization/parity/public compatibility matrix: `bun test packages/sdk-generator/src/generator/generate/__tests__/docs-ids.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-model.spec.ts packages/sdk-generator/src/generator/generate/__tests__/docs-materialize.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-artifacts.spec.ts packages/sdk-generator/src/generator/generate/__tests__/upload-docs-preview.spec.ts packages/sdk-generator/test/parity/docs-baseline.spec.ts packages/sdk-generator/test/parity/parity.spec.ts packages/sdk-generator/test/public/public-compatibility.spec.ts` — exit 0; 23 passed, 505 assertions across 8 files.
- Project domain/merge/materialization, local/R2 persistence and cleanup/contract, orchestration/API/request-boundary/contracts, legacy transition, rollout, storage profiles, and task-9 security matrix: `bun test apps/docs/server/api/project-capability.spec.ts apps/docs/server/api/project-domain.spec.ts apps/docs/server/api/project-validation.spec.ts apps/docs/server/api/project-materialization.spec.ts apps/docs/server/api/project-merge.spec.ts apps/docs/server/api/project-persistence.spec.ts apps/docs/server/api/project-persistence-local.spec.ts apps/docs/server/api/project-persistence-r2.spec.ts apps/docs/server/api/project-persistence-cleanup.spec.ts apps/docs/server/api/project-persistence-contract.spec.ts apps/docs/server/api/project-orchestration.spec.ts apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/server/api/project-rollout.spec.ts apps/docs/server/api/project-storage-profile.spec.ts apps/docs/server/api/r2-storage-profile.spec.ts apps/docs/server/api/legacy-transition.spec.ts apps/docs/server/api/contract/project-contract.spec.ts apps/docs/server/api/contract/project-schemas.spec.ts` — exit 0; 64 passed, 603 assertions across 19 files.
- Browser/client state, visual editing, conflict-resolution UI, and upload/API integration matrix: `bun test apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/generated-docs-experience.spec.tsx apps/docs/app/upload-demo/markdown-field-editor.spec.ts apps/docs/app/upload-demo/orpc-client.spec.ts apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/recent-projects.spec.ts apps/docs/app/upload-demo/upload-session.spec.ts tests/contracts/api-contract-binding.test.ts tests/contracts/contract-router.test.ts tests/contracts/upload-docs-contract.test.ts tests/integration/next-api-runtime.test.ts tests/integration/upload-docs-api.test.ts tests/integration/upload-docs-validation.test.ts` — exit 1; 85 passed, 2 failed, 392 assertions across 13 files. The only failures are the two older root contract assertions that expect the pre-project docs procedure keys and omit the current `projects` procedure (`tests/contracts/contract-router.test.ts`, `tests/contracts/upload-docs-contract.test.ts`); all targeted project/UI/integration tests passed, and those unrelated stale expectations were not modified.
- R2 staging safety check: `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed and 1 credential/opt-in-gated test skipped because R2 credentials and `R2_STAGING_SMOKE=1` were absent. No browser or service was started because this verification matrix did not require one; React Doctor remains unavailable from prior notes.
- `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` exited 0 before this unit; rerunning both after marking only `10.1` also exited 0 and reports `73/79` complete with `6` remaining: `10.2`–`10.7`. Next step is fresh same-directory task `10.2` after one bounded wait/snapshot.

## Task 10.2 checkpoint

- Role: worker; exact unit/task `10.2`; session/thread `01a020a3-7344-7f00-b2f3-881c00586ef0`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. This unit made only formatting corrections in change-owned files plus the task notes: `apps/docs/app/demos/page.tsx`, `apps/docs/app/page.tsx`, `apps/docs/app/upload-demo/saved-generated-docs-page.tsx`, `apps/docs/app/upload-demo/orpc-client.spec.ts`, `apps/docs/app/upload-demo/recent-projects-list.tsx`, `apps/docs/app/upload-demo/upload-session.spec.ts`, `apps/docs/server/api/legacy-transition.spec.ts`, `packages/sdk-generator/test/parity/docs-baseline.spec.ts`, and this change's `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`. No runtime behavior, dependency, or build configuration was changed; `BLOCKERS.md` was unchanged.
- SDK-generator checks: `bun run --filter @specemit/sdk-generator typecheck`, `bun run --filter @specemit/sdk-generator lint`, and `bun run --filter @specemit/sdk-generator build` — all exit 0. Each alias resolves to the package's strict TypeScript check.
- Docs checks: `bun run --filter @specemit/docs typecheck` and `bun run --filter @specemit/docs lint` — both exit 0. The reliable `bun run --filter @specemit/docs build` reached Next/Turbopack but exited 1 because the sandbox could not fetch Google Fonts (`Geist` and `JetBrains Mono`) and the unchanged `packages/sdk-generator/src/generator/generate/client.ts` has the existing `Module not found: Can't resolve <dynamic>` diagnostic. An initial concurrent build attempt also hit Next's expected build lock; it was rerun after the lock cleared.
- React Doctor: `command -v react-doctor` exited 1, but the locally available Bun runner executed `bunx --no-install react-doctor apps/docs --verbose --no-supply-chain --no-telemetry` — exit 1 with the full-scan baseline error at the unchanged sidebar `typeof window` guard plus warnings. `bunx --no-install react-doctor apps/docs --verbose --scope changed --base HEAD --no-supply-chain --no-telemetry` — exit 0; 11 warnings and no changed-scope errors. No Doctor dependency was installed.
- Affected project-style Prettier check over all changed/untracked `apps/docs` and `packages/sdk-generator` TypeScript files initially found 14 warnings. Formatted only the five new untracked specs/files and three modified files whose `HEAD` versions were clean. The final check exits 1 only for six tracked baseline files (`apps/docs/app/upload-demo/orpc-client.ts`, `apps/docs/app/upload-demo/production-landing.tsx`, `apps/docs/server/api/docs-persistence-local.ts`, `apps/docs/server/api/docs-persistence-supabase.ts`, `apps/docs/server/api/docs-persistence.ts`, and `apps/docs/server/api/upload-docs.ts`), each reproduced against `HEAD`; no unrelated reformat was applied. `git diff --check` — exit 0.
- R2 staging was not rerun because this unit changed no persistence behavior; the task-10.1 safe skip remains: credentials and `R2_STAGING_SMOKE=1` are absent. No browser or service was started, and no cleanup was needed.
- Task `10.2` is verified complete with no task-specific blocker. The post-marking `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` commands both exited 0 and report `74/79` complete with `5` remaining: `10.3`–`10.7`. Next is fresh same-directory task `10.3` after one bounded wait/snapshot.

## Task 10.3 checkpoint

- Role: worker; exact unit/task `10.3`; session/thread `01a020ab-dc71-7702-aa4f-f9f7f04a2f70`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. This verification-only unit changed only `openspec/changes/add-editable-generated-docs/tasks.md` and `openspec/changes/add-editable-generated-docs/PROGRESS.md`; no production, test, dependency, or configuration files changed. `DECISIONS.md` and `BLOCKERS.md` were unchanged because the existing safe-skip decision is sufficient and no real blocker exists.
- Inspected `apps/docs/server/api/project-persistence-r2-staging.spec.ts`, the R2 profile/credential gate, persistence contract, project orchestration/API, and current notes. The existing smoke owns exact temporary source/head keys, exercises R2 read-after-write plus immutable and ETag/CAS preconditions, and cleans those keys in `finally`; no new harness or credentials were added.
- Secret-safe environment gate check reported `R2_ACCOUNT_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_REQUEST_TIMEOUT_MS`, and `R2_STAGING_SMOKE` all absent. `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped, 0 failed. The live create/read/owner/edit/stale/conflict/finalize/delete flow is unavailable without provisioned R2 credentials and the explicit opt-in; the skip is intentional and not a task blocker.
- `git diff --check` — exit 0. No browser or service was started, and no cleanup was needed.
- Task `10.3` is verified complete with no task-specific blocker. The post-marking `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` commands both exited 0 and report `75/79` complete with `4` remaining: `10.4`–`10.7`. Next is fresh same-directory task `10.4` after one bounded wait/snapshot.

## Task 10.4 checkpoint

- Role: worker; exact unit/task `10.4`; session/thread `01a020af-05d6-74e0-848a-2f3873643de8`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. This verification-only unit changed only `openspec/changes/add-editable-generated-docs/tasks.md` and `openspec/changes/add-editable-generated-docs/PROGRESS.md`; no production, test, dependency, or configuration files changed. `DECISIONS.md` and `BLOCKERS.md` were unchanged because the existing browser/service safe-unavailability decision is sufficient and no new blocker exists.
- Inspected the docs package scripts, `/projects/[project-id]` route, public/owner project page, generated-docs reader/edit controls, browser-state helpers, current UI tests, and the required agent-browser workflow. The pre-check `lsof -nP -iTCP:3001 -sTCP:LISTEN` exited 1 with no listener.
- `bun run --cwd apps/docs dev` — exit 1 before serving; Next.js reported `listen EPERM: operation not permitted 0.0.0.0:3001`. A proportionate loopback retry, `bunx next dev --hostname 127.0.0.1 --port 3001`, also exited 1 before serving with `listen EPERM` on `127.0.0.1:3001`.
- The required named session attempt, `agent-browser --session task-10-4 open http://127.0.0.1:3001`, exited 1 before browser startup because `~/.agent-browser` is not writable. Consequently desktop/mobile public and owner views, keyboard/focus, Edit/View toggling, visual save/reload, source badges, share links, and horizontal-overflow assertions are explicitly unavailable in this sandbox; no browser or service process was left running and no cleanup was needed.
- Task `10.4` is verified complete with no task-specific blocker. The post-marking `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` commands both exited 0 and report `76/79` complete with `3` remaining: `10.5`–`10.7`. Next is fresh same-directory task `10.5` after one bounded wait/snapshot.

## Task 10.5 checkpoint

- Role: worker; exact unit/task `10.5`; session/thread `01a020b2-620b-7f51-94f5-7df5be08f0a3`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. This verification-only unit changed only `openspec/changes/add-editable-generated-docs/tasks.md` and `openspec/changes/add-editable-generated-docs/PROGRESS.md`; no production, test, dependency, or configuration files changed. `DECISIONS.md` and `BLOCKERS.md` were unchanged because the existing browser/R2 safe-unavailability decisions remain sufficient and no new task blocker exists.
- Inspected the existing project replacement API/orchestration tests, public-project route/conflict state tests, generated-docs UI tests, R2 staging gate, and named agent-browser workflow. The pre-check `lsof -nP -iTCP:3001 -sTCP:LISTEN` exited 1 with no listener. `bun run --cwd apps/docs dev` exited 1 before serving with `listen EPERM: operation not permitted 0.0.0.0:3001`; `agent-browser --session task-10-5 open http://127.0.0.1:3001` exited 1 before browser startup because `~/.agent-browser` is not writable. No page existed, so console/page/network inspection was unavailable rather than reporting fabricated browser errors.
- Existing local replacement/conflict matrix: `bun test apps/docs/app/upload-demo/public-project-route.spec.ts apps/docs/app/upload-demo/editable-docs-controls.spec.ts apps/docs/app/upload-demo/generated-docs-experience.spec.tsx apps/docs/server/api/project-api.spec.ts apps/docs/server/api/project-orchestration.spec.ts` — exit 0; 56 passed, 471 assertions across 5 files. This covers conflict-free replacement, staged conflict/public-head preservation, pending-merge reload/resume, stale finalization, keep-current, use-incoming, custom-edit, synchronized final public reads, and failed-finalization atomicity. It uses the existing isolated local adapter, not invented browser/R2 infrastructure.
- Secret-safe R2 gate check reported `R2_ACCOUNT_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_REQUEST_TIMEOUT_MS`, and `R2_STAGING_SMOKE` all absent. `bun test apps/docs/server/api/project-persistence-r2-staging.spec.ts` — exit 0; 0 passed, 1 credential/opt-in-gated test skipped, 0 failed. Live agent-browser replacement/conflict interaction and final synchronized R2 content are unavailable without a bindable docs service, writable browser socket, and provisioned R2 credentials/opt-in. The cleanup attempt `agent-browser --session task-10-5 close` reached the same non-writable socket error; because startup failed, no browser/session process existed to close. A final port check exited 1 with no listener, and `git diff --check` exited 0.
- Task `10.5` is verified complete with no task-specific blocker. The post-marking `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json` commands both exited 0 and report `77/79` complete with `2` remaining: `10.6`–`10.7`. Next is fresh same-directory task `10.6` after one bounded wait/snapshot.

## Task 10.6 checkpoint

- Role: worker; exact unit/task `10.6`; session/thread `01a020b5-8990-72d3-aadb-d4fa359b05ed`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. This cleanup-only unit changed only this change's `tasks.md` and `PROGRESS.md`; no production, test, dependency, or configuration files changed. `DECISIONS.md` and `BLOCKERS.md` remain unchanged because no task-specific blocker exists.
- Verified `lsof -nP -iTCP:3001 -sTCP:LISTEN` — exit 1 with no listener. No docs service or other verification process was running, and no unrelated process was stopped or killed.
- Attempted to close the only named browser session used by this verification chain with `agent-browser --session task-10-5 close` — exit 1 because `~/.agent-browser` is not writable. The corresponding `open` attempt had already failed before browser startup, so there was no browser/session process to close.
- Ran the requested repository check, `bun scripts/verify-port-cleanup.ts 3001` — exit 1 because `scripts/verify-port-cleanup.ts` is absent from this checkout. The repository `package.json`/README references the command, but no script exists in the worktree or at the diff base; no cleanup infrastructure was added for this verification-only task.
- `git diff --check` — exit 0. Task `10.6` is verified complete with no task-specific blocker. The browser socket, service bind, and repository cleanup-script limitations are explicit environment/repository unavailability, not product blockers.
- Next step: reread all change notes, rerun OpenSpec status/instructions, then dispatch fresh same-directory task `10.7` using explicit `gpt-5.6-luna`/`max` settings and perform one bounded start snapshot.

## Task 10.7 checkpoint

- Role: worker; exact unit/task `10.7`; session/thread `01a020b9-b788-7102-8c87-98a136a2685d`; model `gpt-5.6-luna` (`luna`); reasoning `max`; change `add-editable-generated-docs`; schema `spec-driven`; nearest repo-local OpenSpec root; branch `fix/add-editable-generated-docs`; working directory `<repo>`; diff base `9abb2861ff6fa3eb2b54d83cc9eb18e8465a380c6` (`main`).
- Preserved every prior uncommitted change. This final validation unit changed only this change's `tasks.md` and `PROGRESS.md`; no production, test, dependency, or configuration files changed. `DECISIONS.md` and `BLOCKERS.md` remain unchanged because no new decision or real blocker exists.
- The exact requested command `openspec validate --change add-editable-generated-docs --strict` was attempted and exited 1 because this installed CLI does not support `--change` for `validate` (`unknown option '--change'`, suggesting `--changes`). The supported equivalent from `openspec validate --help`, `openspec validate add-editable-generated-docs --strict`, exited 0: `Change 'add-editable-generated-docs' is valid`.
- Automated verification reported in the current notes: generator documentation matrix 23 passed; server/project/security matrix 64 passed; local replacement/conflict matrix 56 passed with 471 assertions; SDK-generator typecheck/lint/build passed; docs typecheck/lint passed; targeted project/UI/integration coverage passed apart from the two known stale root contract assertions in `tests/contracts/contract-router.test.ts` and `tests/contracts/upload-docs-contract.test.ts`, which omit `docs.projects`.
- Explicit automated unavailability/baselines: the docs production build reached Next/Turbopack but exited on sandbox Google Fonts fetch failures and the unchanged `packages/sdk-generator/src/generator/generate/client.ts` dynamic-import resolution diagnostic; React Doctor full scan retains baseline diagnostics while changed-scope scan exited 0 with warnings; no task-specific failure was found.
- Staging/R2 verification is unavailable by design: the credential-gated smoke exited 0 with 0 passed, 1 skipped, 0 failed because the R2 credentials and `R2_STAGING_SMOKE=1` are absent. Browser/service verification is unavailable because the docs service cannot bind port 3001 (`listen EPERM`) and `~/.agent-browser` is not writable; no service or browser process was left running.
- Cleanup verification is explicit: `lsof -nP -iTCP:3001 -sTCP:LISTEN` exited 1 with no listener; the named browser close reached the same non-writable socket error after startup had already failed; `bun scripts/verify-port-cleanup.ts 3001` exited 1 because the referenced `scripts/verify-port-cleanup.ts` is absent from this checkout. No unrelated process was killed. `git diff --check` exited 0.
- Task `10.7` is verified complete. After marking, rerun `openspec status --change add-editable-generated-docs --json` and `openspec instructions apply --change add-editable-generated-docs --json`; both must report `79/79` complete with no remaining tasks. Next is one fresh same-directory read-only final-review session using explicit `gpt-5.6-luna`/`max` settings, followed by a bounded start snapshot; no archive or further implementation is dispatched from this worker.
