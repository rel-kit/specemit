## 1. Generator Baseline And Documentation Model

- [x] 1.1 Add fixture-backed baselines for representative OpenAPI 3.0 and 3.1 documentation artifact paths, bytes, preview pages, and navigation before restructuring generation.
- [x] 1.2 Define strict `DocumentationModel`, page/node, semantic ID, editable-kind, and generated-structure types inside the existing generator docs boundary.
- [x] 1.3 Implement deterministic semantic IDs for overview, tag, and operation title/summary/description nodes, including unique operation-ID and method/path fallback rules.
- [x] 1.4 Build one documentation model from the parsed OpenAPI/client data now consumed separately by `createDocumentationArtifacts` and `createRenderedDocsPreview`.
- [x] 1.5 Add a pure model materializer that emits generated docs artifacts, preview pages, navigation, and source-operation metadata without developer overrides.
- [x] 1.6 Route the existing docs artifact and preview entry points through the shared model while preserving their public types and no-override behavior.
- [x] 1.7 Add generator tests for stable identities, duplicate or absent operation IDs, parameter/response keys, normalized Markdown values, and operation path changes.
- [x] 1.8 Prove exact no-override artifact path/content parity and equivalent preview semantics against the baselines from 1.1.

## 2. Project Domain And Reconciliation

- [x] 2.1 Define Zod schemas and strict TypeScript types for project head, source, generation, revision, user override, pending update, resolution, and public/owner projections with `schemaVersion: 2`.
- [x] 2.2 Implement project/edit capability generation, SHA-256 token hashing, constant-time authorization comparison, and redacted error helpers.
- [x] 2.3 Implement deterministic Markdown normalization, resolved-value lookup, SDK/User authorship and last-edit derivation, and redundant-override removal.
- [x] 2.4 Implement server-side single-field validation for known editable node IDs, supported Markdown, immutable fenced code, and centralized size limits.
- [x] 2.5 Materialize a project revision from an immutable generation plus sparse overrides and verify that reopening returns identical resolved docs/navigation/artifacts.
- [x] 2.6 Implement the pure semantic three-way merge over previous baseline, current resolved content, and incoming baseline.
- [x] 2.7 Cover incoming-only changes, user-only changes, equal changes, divergent changes, additions, unedited deletions, overridden deletions, operation fallback, and ambiguous identities in one focused merge test matrix.
- [x] 2.8 Implement resolution application for Keep current, Use incoming, Custom edit, and deletion, with correct overrides, authorship, and retained-note behavior.

## 3. Project Persistence And R2

- [x] 3.1 Introduce a project persistence adapter that reads/writes private heads, source/artifact objects, metadata manifests, pending updates, and deletion tombstones without exposing storage payloads to callers.
- [x] 3.2 Implement the local development/test adapter with atomic file replacement, compare-and-swap semantics, corruption detection, and isolated test directories.
- [x] 3.3 Add the pinned `aws4fetch` dependency and fail-fast R2 profile configuration for account endpoint, private bucket, access key, secret, and request timeouts.
- [x] 3.4 Implement signed R2 GET/PUT/DELETE operations, `If-None-Match` immutable writes, ETag reads, and `If-Match` head replacement with typed 404/412/storage failures.
- [x] 3.5 Implement atomic project create/save/prepare/finalize/delete orchestration so immutable objects are written before a single conditional head update.
- [x] 3.6 Store and resume one pending-update key without advancing the public revision; invalidate or reject it when its base revision is stale.
- [x] 3.7 Add safe cleanup support for unreachable staging/merge objects while excluding every object referenced by a live project head or revision.
- [x] 3.8 Run the same persistence contract suite against the local adapter for create/read/public projection/authorization/CAS conflict/pending merge/finalize/delete/corruption.
- [x] 3.9 Add a credential-gated R2 staging smoke test that proves immediate read-after-write, immutable create conditions, and stale head rejection.

## 4. Next.js Project API Contract

- [x] 4.1 Add local oRPC/Zod procedures for `create`, `getPublic`, `openOwner`, `saveEdits`, `prepareReplacement`, `readReplacementFile`, `finalizeReplacement`, `discardReplacement`, `delete`, and `importLegacy` under `docs.projects`.
- [x] 4.2 Reuse the existing upload validation/generation path to create the first source, generation, revision, head, and one-time edit capability.
- [x] 4.3 Implement distinct public and owner project reads so public responses contain resolved docs only and owner responses add source summary, code artifacts, API Reference input, edit metadata, and pending merge data.
- [x] 4.4 Implement revision-checked visual edit saves that return a committed owner/public projection or a typed validation, authorization, stale, corrupted, or storage failure.
- [x] 4.5 Implement replacement preparation using the existing OpenAPI validation/generator path so every valid upload stages one immutable pending update without changing the current revision.
- [x] 4.6 Implement replacement finalization that validates complete resolutions, rematerializes artifacts, rechecks the base revision, and commits through one conditional head update.
- [x] 4.7 Implement authorized project deletion and explicit legacy-record import without silently deleting or extending the legacy record.
- [x] 4.8 Require same-origin mutation requests and bearer edit capabilities, tighten project mutation CORS behavior, enforce centralized request limits, and keep safe typed errors free of source/token data.
- [x] 4.9 Add contract and integration tests for every project success/failure variant, public/private field separation, stale saves, invalid replacement isolation, resumable conflicts, atomic finalization, and deletion.

## 5. Browser Project State And Project Route

- [x] 5.1 Replace new-project remembered-cookie writes with a versioned local-storage recent-project helper that supports multiple entries, deduplication, refresh, forget, delete, malformed-state recovery, and no time expiry.
- [x] 5.2 Add unit tests proving local forget/clear never calls cloud delete and successful cloud delete removes the local entry.
- [x] 5.3 Navigate successful new project creation to `/projects/[project-id]` only after the server commits the first revision; keep an unsaved generated session usable when persistence fails.
- [x] 5.4 Add `/projects/[project-id]` with public-project loading, unavailable/deleted/corrupted states, and reuse of the current generated docs reader.
- [x] 5.5 Open the owner projection when a matching local edit capability exists, and render Code/API Reference/source actions only after server authorization succeeds.
- [x] 5.6 Add Copy public link, Copy edit link using a URL fragment, fragment import/validation, immediate fragment removal, local Forget, and confirmed Delete project actions.
- [x] 5.7 Update the landing recent-project list and copy to explain public viewing, local edit capability storage, unrecoverable cleared access, and non-expiring cloud projects accurately.
- [x] 5.8 Add UI tests for public-only access, owner access, fragment import, missing/invalid capability, multiple recent projects, forget, delete, and browser-storage clearing.

## 6. Visual In-Place Editing

- [x] 6.1 Add exact compatible Tiptap packages required for React, StarterKit, Markdown, and the approved minimal extensions; avoid collaboration, comments, image, table, and CMS dependencies.
- [x] 6.2 Build a constrained visual Markdown field editor and round-trip tests for paragraphs, emphasis, strong text, safe links, immutable inline/code blocks, blockquotes, and ordered/unordered lists.
- [x] 6.3 Build inline title/summary/description controls with SDK/User and last-edited metadata.
- [x] 6.4 Add per-field hover/focus/touch pens to the selected docs page while keeping method/path/parameter/request/response/schema/security/example/SDK surfaces read-only.
- [x] 6.5 Reuse the current Tiptap editor in place without arbitrary prose insertion or page-wide mode state.
- [x] 6.6 Implement per-field Save/Cancel, server validation errors, and draft retention after failed saves.
- [x] 6.7 Implement stale-save recovery that preserves the rejected draft and offers reload plus reapply without overwriting the newer cloud revision.
- [x] 6.8 Add focused React/UI tests for editability boundaries, provenance changes, restore-generated behavior, custom prose, cancel, failed save, successful reload, and stale-save handling.

## 7. Replacement Upload And Conflict Workspace

- [x] 7.1 Add an owner-only Upload new version action that sends the current base revision and preserves the visible project during validation/generation.
- [x] 7.2 Keep conflict-free replacements staged until explicit Apply and show their complete changed-file summary.
- [x] 7.3 Build the Pierre split/unified current/staged file workspace with semantic annotations, unresolved count, and keyboard-accessible navigation.
- [x] 7.4 Implement per-conflict Keep current and Use incoming choices for changed values and keep/delete choices for removed operations.
- [x] 7.5 Implement Custom edit with the same constrained visual editor and User authorship.
- [x] 7.6 Implement confirmed Use incoming for all conflicts and Keep current for all conflicts actions without changing automatic non-conflicting decisions.
- [x] 7.7 Disable submission until every conflict is validly resolved, submit the complete resolution map once, and retain choices after typed finalization failures.
- [x] 7.8 Resume a valid pending merge after reload, reject stale finalization cleanly, and keep the last committed revision visible to public readers throughout.
- [x] 7.9 Add UI/integration tests for all per-conflict choices, both bulk actions, custom edits, incomplete submission, reload/resume, stale head, failed storage commit, and successful resolved sync.

## 8. Legacy Transition And Rollout

- [x] 8.1 Keep the existing `/[doc-id]` legacy open/delete path and remembered cookie behavior unchanged for unexpired records during the transition window.
- [x] 8.2 Add Copy to project to an authorized legacy record and verify the new project is independent while the old record retains its original expiry/delete semantics.
- [x] 8.3 Add separate legacy-read and new-project storage configuration so production can read Supabase records while writing all enabled new projects to R2.
- [x] 8.4 Add a rollout switch that can disable new project creation/mutations without rewriting or deleting existing R2 project objects.
- [x] 8.5 Switch uploads and demos to project creation only after project API/UI verification passes; stop creating new Supabase records when the rollout switch is enabled.
- [x] 8.6 Document the one-window transition, required R2 environment variables, private-bucket policy, bucket-scoped credentials, rollout/rollback steps, monitoring signals, and later Supabase cleanup boundary.
- [x] 8.7 Add regression coverage proving legacy reopen/delete still works, legacy import is explicit, and new project references never enter the legacy cookie.

## 9. Security, Limits, And Integrity

- [x] 9.1 Enforce the allowed Markdown schema on the server and renderer, reject raw HTML/executable MDX/unsupported nodes, and allow only safe link protocols and attributes.
- [x] 9.2 Centralize and document OpenAPI upload, single-field edit, materialized-doc, and stored-object limits with typed failures before mutation.
- [x] 9.3 Verify edit tokens and R2 credentials are absent from normal URLs, responses, logs, telemetry, public projections, and client/server error messages.
- [x] 9.4 Add schema-version/integrity checks for every stored object and return an unavailable/corrupted state without partial rendering or repair writes.
- [x] 9.5 Configure or document edge rate-limit rules for unauthenticated project creation and failed mutation attempts, and add application tests for the corresponding typed responses.
- [x] 9.6 Add security regression tests for unauthorized public-to-owner escalation, invalid/guessed tokens, unsafe rich content, oversized requests, malformed R2 payloads, and source/code leakage.

## 10. Verification And Handoff

- [x] 10.1 Run targeted Bun tests for generator documentation, project domain/merge, materialization, persistence adapters, API contracts/integration, browser state, visual editing, conflict resolution, legacy transition, and security.
- [x] 10.2 Run the docs and generator typechecks/lints/builds plus React Doctor after the React changes; fix only failures caused by this change.
- [x] 10.3 Run the credential-gated R2 end-to-end smoke flow for create, public open, owner open, edit/save/reopen, stale save, conflicting replacement, finalization, and delete. (Waived 2026-11-15 by the user: R2 is unreachable from the verification network; see BLOCKERS.md.)
- [x] 10.4 Start the docs app on port `3001` and use a named `agent-browser` session to verify desktop/mobile public/owner views, keyboard/focus/touch pens, inline save/reload, metadata, share links, and no horizontal overflow.
- [x] 10.5 Use `agent-browser` to exercise conflict-free/conflicting staged review, split/unified files, each per-item option, custom edit, bulk options, reload/resume, Apply/Discard, and final synchronized content; inspect console, page, and network errors.
- [x] 10.6 Close the browser session, stop every service/background process started for verification, and run the repository port-cleanup check.
- [x] 10.7 Run `openspec validate --change add-editable-generated-docs --strict` and report all automated, staging, browser, and cleanup verification completed or explicitly unavailable.

## 11. Corrective Alignment: Inline Prose And Staged File Review

- [x] 11.1 Narrow generator/project editable nodes to page/tag/operation title, summary, and general description; remove developer-prose insertion and parameter/request/response editing while preserving no-override output parity.
- [x] 11.2 Replace Generated/Developer provenance with SDK/User author and last-edited metadata throughout schemas, projections, materialization, merge behavior, and UI copy.
- [x] 11.3 Narrow `saveEdits` to one semantic field and enforce owner capability, base revision, Markdown safety, and immutable fenced-code payloads server-side.
- [x] 11.4 Split OpenAPI sources and every generated artifact body into individual content-addressed local/R2 objects; bump stored schema/version fixtures and keep manifests metadata-only.
- [x] 11.5 Change replacement preparation to always persist one pending update without advancing the public revision; reject inline saves and a second upload while it exists.
- [x] 11.6 Add owner-only selected review-file reads, explicit Apply finalization for conflict-free/conflicting updates, and Discard without a revision change.
- [x] 11.7 Extend the pending update with all source/artifact file changes and semantic conflict locations; auto-merge all non-overridden and technical changes.
- [x] 11.8 Add pinned `@pierre/diffs@1.3.5` and replace custom conflict rendering/diff logic with its stable split/unified, virtualization, and annotation APIs.
- [x] 11.9 Rebuild the review shell from existing `@specemit/ui` file tree, resizable/sheet/scroll, buttons, badges, radio, alert, tooltip, and Markdown editor components with shadcn-token theming.
- [x] 11.10 Replace global Edit/View state with accessible per-field hover/focus/touch pens and inline Save/Cancel; keep metadata inspectable for public visitors and all technical/code surfaces read-only.
- [x] 11.11 Update contract/domain/merge/persistence/API/UI tests for the corrected scope, individual objects, pending-update locks, full file review, Apply/Discard, capability import, and atomic public visibility.
- [x] 11.12 Run targeted Bun tests and typechecks, React Doctor, strict OpenSpec validation, and desktop/mobile `agent-browser` flows; clean up all services and sessions.

## 12. Corrective Alignment: Full-Document Editing And Bucket Artifacts

- [x] 12.1 Replace semantic field-save input with one existing Markdown/MDX artifact path and a complete document value; keep source, metadata JSON, API Reference, and SDK/code ineligible.
- [x] 12.2 Track document override authorship/hash metadata on each revision and reopen the exact committed materialized artifact bytes instead of reconstructing field overrides.
- [x] 12.3 Expand the existing Tiptap editor to the generated-document schema, including headings, horizontal rules, editable fenced code, and official Tiptap table support while preserving frontmatter and rejecting executable MDX/unsafe URLs.
- [x] 12.4 Replace per-field pens with one accessible Edit document action and document-scoped Save/Cancel/stale-draft recovery on the selected rendered page.
- [x] 12.5 Reconcile overridden document artifacts by exact path with pinned `node-diff3@3.2.1` across base/current/incoming generation while continuing to auto-merge source, metadata, and SDK/code artifacts.
- [x] 12.6 Prove local and mocked R2 adapters write edited Markdown/MDX as separate `projects/{projectId}/artifacts/{sha256}/{artifactPath}` objects and keep revision manifests body-free.
- [x] 12.7 Update contract, domain, materialization, merge, API, persistence, and UI tests for whole-document editing and exact reopen behavior.
- [x] 12.8 Run targeted Bun tests, typechecks, React Doctor, production build, strict OpenSpec validation, and desktop/mobile `agentbrowser` save/reload verification; clean up started services.

## 13. Corrective Alignment: Notion-Style Editor Surface

- [x] 13.1 Replace the branded toolbar with an unbranded, shadcn-themed block toolbar and Tiptap BubbleMenu; verify keyboard formatting, desktop/mobile layout, and absence of Tiptap branding.
- [x] 13.2 Match the referenced borderless Notion canvas with contextual block/text menus, render shared Save/Cancel actions above and below it, and verify both action locations on desktop/mobile.
- [x] 13.3 Add an official Tiptap per-block hover handle with adjacent add/options controls, exact-block transformations/duplicate/delete, drag reordering, and desktop/touch/keyboard browser verification.
