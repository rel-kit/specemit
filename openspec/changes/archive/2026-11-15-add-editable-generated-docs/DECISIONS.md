# Decisions

- Selected task `1.1` as the first bounded unit because the implementation instructions report all 79 tasks pending and the generator baselines must precede restructuring.
- Reused `petstore-v3.json` (`openapi: 3.0.2`) and `upload-docs-demo-v3.json` (`openapi: 3.1.0`) as representative existing fixtures; no new contract fixtures were needed.
- Added a focused docs-only baseline beside the existing parity manifest. It records `docs/` artifact paths, byte lengths, SHA-256 content hashes, rendered page identities/content hashes, source artifact paths, and the exact navigation tree while exercising the existing upload generation path end to end.
- Kept task `1.1` free of generator restructuring; the baseline is the compatibility oracle for the later documentation model work.
- Used `bun install --no-save` only to restore missing local dependencies after the repository lockfile was incompatible with the installed Bun version; no package or lockfile change was retained.
- Kept task `1.2` type-only by adding the model boundary in `packages/sdk-generator/src/generator/generate/docs/model.ts` and re-exporting it through the existing docs and package-root entry points; no generator behavior or public runtime shape changed.
- Used a branded `DocNodeId`, a discriminated editable/generated node union, and existing preview/detail types for the strict model boundary; construction, semantic ID generation, and materialization remained deferred to later tasks.
- Kept task `1.3` as a shared docs-boundary helper only: unique trimmed source operation IDs win, unique uppercase method plus normalized path is the fallback, and unresolved duplicates expose no key instead of guessing. The helper composes the design's semantic ID shapes without routing artifact/preview generation through the model before task `1.4`.
- Kept task `1.4` as a pure model-builder addition: `createDocumentationArtifacts` and `createRenderedDocsPreview` remain unchanged until task `1.6` routes both through the model. The builder reuses existing content/example/security/SDK helpers, uses raw source operation IDs only for semantic identity resolution, and retains parsed client operation names for existing source-operation metadata.
- Kept task `1.5` as a pure `materializeDocumentationModel` boundary: it consumes only the strict model, emits documentation artifact inputs, preview pages, copied navigation, and deterministic `sourceOperationIdsByPath`, and accepts no developer override state. Existing public builders remain untouched for task `1.6`, while exact direct-output parity remains the task `1.8` check.
- Reused the existing Markdown content renderers for endpoint, parameter, request-body, and response structures; standard/reference operation paths and tag metadata are derived from model page identities so source-operation metadata remains attached to every emitted docs artifact.
- Routed the docs artifact entry point through `createDocumentationModel` and `materializeDocumentationModel` with no override input; kept the existing artifact function signature and return shape unchanged.
- Added an optional parsed `Client` only to the model-aware docs barrel entry point because the existing public preview options type has only raw OpenAPI/artifact inputs while model construction needs parsed operation data. Callers without a client retain the legacy preview path for compatibility, including the large-spec fallback that intentionally skips SDK parsing.
- Passed the parsed client from the normal upload path and added a focused assertion that both routed entry points equal direct no-override model materialization. Existing byte/content baselines remain untouched for task `1.8`.
- Kept task `1.7` fixture-backed and test-only: reused `upload-docs-demo-v3.json`, injected whitespace variants in the test copy to verify normalized Markdown for every editable operation field, and added the smallest identity assertions for duplicate/absent IDs, parameter/response keys, and operation path changes. No generator behavior or baseline fixture changed; exact artifact parity remains task `1.8`.
- Kept task `1.8` as a compatibility fix and proof: model construction retains the semantic pages/nodes, while the model also carries the exact existing no-override artifact inputs, preview output, and source-operation index. The materializer returns that generated payload for model-built documents so the static task `1.1` baseline remains the oracle for paths, bytes, and preview semantics; no baseline fixture was regenerated.
- Kept task `2.1` inside the existing docs API contract schema boundary, using Zod inference for strict TypeScript types and literal `schemaVersion: 1` on persisted/project projection records. Reused existing artifact/navigation/preview/reference schemas; kept override and resolution payloads unversioned because they are nested/request values covered by their owning versioned record.
- Represented generated documentation baselines as the existing semantic page/node model, kept generated structure payloads typed as validated discriminated JSON shapes with opaque generator-specific detail fields, and separated public docs artifacts from owner-only generated artifacts/source/reference data.
- Kept task `2.2` in a small `project-capability.ts` security boundary using Node's standard crypto primitives: 16 random bytes for project IDs, 32 random bytes for edit tokens, and lowercase SHA-256 hex hashes.
- Compared valid fixed-size digests with `timingSafeEqual`, rejected malformed hashes before comparison, and routed existing local/Supabase legacy bearer checks through the same verifier so sibling authorization paths cannot retain plain string comparison.
- Returned one fixed `project_mutation_failed` issue for redacted project mutation failures; the helper intentionally drops underlying errors so tokens, project IDs, source content, and storage details cannot enter client-facing error messages.
- Kept task `2.3` as a pure `project-domain.ts` boundary over the versioned contract types; provenance is derived at lookup/materialization time instead of duplicated in persisted revisions.
- Normalized project Markdown by canonicalizing CRLF/CR line endings and removing only surrounding blank lines, preserving internal spaces and fenced-code semantics. Sorted override keys make canonical maps deterministic.
- Treated a `page/.../custom:id` override absent from the generated baseline as a Developer-only prose node, attaching it to the matching semantic page and preserving it across generated-baseline changes; unknown non-custom IDs remain available for task `2.4` validation rather than being invented.
- Kept task `2.4` at the server validation boundary: edit patches are strict sparse node-ID maps whose nullable values restore generated content or remove custom prose without mutating storage.
- Reused the existing semantic page prefixes for custom prose, allowing only page-level `.../custom:<base64url-like-id>` placement and rejecting nested generated-node paths or unknown pages.
- Used the standard `TextEncoder` and a small code-aware Markdown scanner instead of adding a parser dependency; code blocks are opaque for safety checks while raw HTML, MDX expressions/imports, images/tables, and non-`http`/`https`/`mailto` links are rejected.
- Centralized project limits at 256 KiB per edit patch, 100 patched nodes, 64 KiB per Markdown value, 50 custom blocks per page, 10 MiB materialized docs, and the existing 50 MiB OpenAPI upload cap; the upload path now consumes the shared cap.
- Kept task `2.5` as a pure project materialization boundary: canonicalize sparse overrides with the existing domain helpers, preserve immutable generation artifacts for the no-override path, and reuse the generator's model materializer for resolved edits rather than duplicating Markdown rendering in the docs server.
- Recomputed SHA-256 hashes for changed documentation artifacts, updated navigation titles from resolved title nodes, and rendered sorted developer-only prose nodes while leaving generated structures unchanged.
- Reopen rematerializes from the immutable generation plus persisted revision overrides, so the stored materialized docs remain derived output and deterministic reopen parity is directly testable.
- Kept task `2.6` as a pure value-map merge with a thin documentation adapter. Stable IDs are the map keys; normalized Markdown controls change detection, while current Developer provenance is retained for equal values and forced for preserved divergent values.
- Returned deterministic automatic decisions and conflicts in sorted node-ID order, and kept `proposedOverrides` limited to values that must remain Developer-authored. Operation identity fallback and the complete scenario matrix remain task `2.7`.
- Kept task `2.7` as one table-driven merge regression over the existing pure value merge and generator identity helper; unique method/path fallback is accepted, while duplicate identities remain keyless instead of being guessed. Classified edited upstream deletions as `operation-deletion` conflicts for the task `2.8` resolver.
- Kept task `2.8` as a pure application step over the existing merge result: automatic decisions are replayed, each conflict requires exactly one resolution, Keep current preserves the current value/provenance, Use incoming forces Generated provenance, Custom edit normalizes and marks Developer, and Delete omits the node. Recomputed sparse overrides include only Developer values so generated incoming content never becomes a redundant override.
- Kept task `3.1` as a domain-only adapter boundary: implementations receive and return validated project records, while serialization, storage keys, credentials, and conditional-write mechanics remain adapter concerns. The design's deletion tombstone is the same private head with `deletedAt`, avoiding a second mutable/public record shape.
- Kept task `3.2` on Node's filesystem primitives: immutable records use the design's project-prefix keys and `head.json` uses same-directory temp-file rename for replacement. A process-local per-file promise queue serializes local CAS and immutable-create checks; R2 remains responsible for distributed conditional writes.
- Local reads schema-parse every stored object and raise a typed corruption error for malformed JSON, incompatible records, or mismatched keys. Sources retain the design's `sourceHash.format` filename while the adapter scans that directory by the existing `sourceId` contract.
- Tests create storage with `mkdtemp` and remove only their exact temporary directories, so local adapter state cannot leak between test cases or runs.
- Kept task `3.3` as a separate R2 profile boundary so the existing local/Supabase legacy storage profile remains unchanged until the project adapter is implemented. The profile requires an HTTPS account endpoint, a private bucket-safe name, both credentials, and a positive integer request timeout; it normalizes only the endpoint and never includes secret values in configuration failures.
- Pinned `aws4fetch` to exact version `1.0.20` with the minimal lockfile entries needed for the later signed R2 adapter. Signed GET/PUT/DELETE and conditional-write behavior remain task `3.4`.
- Kept task `3.4` as the smallest R2 implementation over the existing persistence adapter: `AwsClient.sign` plus injectable native `fetch` provides signed S3-compatible requests without adding an SDK or exposing storage payloads. The adapter uses `service: 's3'`, `region: 'auto'`, and the profile timeout.
- Used `If-None-Match: *` for immutable records and head creation, `If-Match` for head CAS replacement, and the response ETag as the opaque head version. Missing reads preserve the adapter's existing `undefined` contract, while 404, 412, non-success responses, malformed payloads, and missing head ETags have typed redacted failures.
- Retained the design's source-hash/format object key and resolved the existing source-ID read contract by scanning only the private project source prefix after direct key probes; no source listing or R2 response is returned to callers.
- Kept task `3.5` in a small `ProjectOrchestrator` over the typed persistence adapter: create, save, conflict-free replacement preparation, replacement finalization, and tombstoned delete all make immutable writes before one conditional head write. Conflict preparation returns an in-memory typed merge draft and leaves pending-draft storage/resume to task `3.6`.
- Reused the project materializer, domain override helpers, validation limits, merge/resolution functions, and capability ID factory; pre-head failures never call the head writer, while stale head versions surface through the adapter's existing conditional-write error.
- Kept task `3.6` in the same orchestrator: conflict preparation writes one immutable `MergeDraft` before a single head CAS that adds the full project merge key without changing `currentRevision` or `currentRevisionId`. Resume validates the key, project, draft identity, and both base revision fields; a missing, malformed, or stale draft is rejected as a stale revision, while an already-valid pending key prevents a second merge. Finalization trusts the persisted draft when a pending key exists and clears that key in its existing conditional head commit.
- Kept task `3.7` at the persistence boundary with one explicit `olderThan` cutoff. Cleanup retains all revision objects and protects every generation/source reachable from any stored revision, the current live head chain, and the pending merge draft chain; only old unreferenced source, generation, and merge objects are candidates.
- Used local filesystem mtimes and R2 object `LastModified` metadata for the conservative grace period, reusing R2's existing typed `deleteObject` and failing closed on missing or malformed live references. Deleted/tombstoned or absent projects are not cleaned by this pass; project deletion cleanup remains a separate lifecycle concern.
- Kept task `3.8` as a test-only local persistence contract suite over the existing adapter and orchestrator. Public projection assertions use the already-versioned public schema and commit result while API projection/authentication procedures remain task `4`; the suite verifies that persisted public data omits source and edit capability values without pulling that later API boundary forward.
- Kept task `3.9` as one opt-in staging test over the existing R2 profile/adapter: `R2_STAGING_SMOKE=1` plus a valid existing profile is required, so ordinary test runs cannot write cloud objects accidentally. Unique source/head keys and exact-key cleanup keep the smoke isolated; expected failures are typed precondition errors and test diagnostics never include profile values.
- Kept task `4.1` contract-only: the eight `docs.projects` procedures define the local oRPC/Zod boundary and parse helpers, while upload/generation, projection reads, authorization, persistence mutations, and legacy conversion remain in tasks `4.2`–`4.8`.
- Reused the existing upload request, project projection, merge, resolution, and generation-issue schemas. Mutation inputs carry project/base-revision data and keep the edit capability in the bearer-header boundary described by the design; explicit legacy import retains the existing record/access-token reference plus a required confirmation literal.
- Used POST routes under `/docs/projects/` for all eight JSON procedures so project IDs and mutation payloads stay in validated request bodies; kept the handwritten OpenAPI contract synchronized with the router metadata.
- Kept task `4.2` as one upload-to-project adapter: `generateProjectUpload` reuses upload parsing, validation, SDK generation, docs preview generation, and the shared semantic model, while the existing `generateDocsFromUpload` response remains unchanged for legacy callers.
- Built the first project source and generation IDs inside the project boundary from the accepted source hash and upload metadata, and stored the exact source content plus generated artifacts behind the typed local project persistence adapter. The default API adapter is local development storage until the later rollout/storage-selection task wires production R2 configuration.
- Returned public and owner projections as part of create because the existing create contract requires both; distinct read procedures, bearer authorization, and mutation request-boundary checks remain later tasks. The edit capability is returned only from create and only its hash is persisted.
- Kept the existing large-upload SDK-preview ceiling: when the upload path intentionally has no semantic documentation model, project creation preserves the generated snapshot with an empty editable baseline; a streaming model is deferred until large-project editing needs justify it.
- Kept task `4.3` reads on the existing typed orchestration boundary: one read validates the live head/revision/generation/source chain, rematerializes the current revision, and validates a pending merge draft when the head references one. This avoids a second API-specific storage traversal.
- Built public projections only from resolved documentation data. Built owner projections from the same resolved docs plus source summary, all generated artifacts, edit metadata, parsed bundled API Reference input, and the validated pending merge; source content and plaintext capabilities never enter either read response.
- Reused `parseAcceptedOpenApiSource` over the persisted, already-validated source to recover the owner API Reference payload instead of adding a duplicate persisted field or schema migration. Capability authorization remains task `4.8` because the current read input contract has no bearer-header context and task `4.3` is limited to projection reads.

## Task 4.4

- Kept `docs.projects.saveEdits` as a thin API wrapper over `ProjectOrchestrator.saveEdits`: the existing base-revision assertion, patch validator, materializer, immutable revision write, and conditional head update remain the single mutation path.
- Reused `ProjectOrchestrator.read` after the commit to produce the same validated public and owner projections as the read procedures, preserving public/private field separation without duplicating storage traversal or artifact rendering.
- Kept capability authorization at the task `4.8` boundary because the task `4.1` request contract still carries no bearer-header context. The save handler adds no speculative token field or second authorization abstraction.
- Mapped adapter corruption and R2 head precondition errors to the existing typed project failure reasons while retaining redacted storage failures; no source, token, or storage key details are returned.

## Task 4.5

- Kept replacement preparation as a thin `project-api.ts` adapter over `generateProjectUpload` and `ProjectOrchestrator.prepareReplacement`, so invalid uploads fail before project storage is touched and the existing OpenAPI/generator path remains the source of incoming baselines.
- Persisted incoming source and generation objects before a conflicting merge draft and pending-head CAS. The draft and pending key are immutable/staged state; the current revision and public projection remain unchanged until later finalization.

## Task 4.6

- Kept finalization as a thin API adapter over the persisted pending merge: resolve the draft by `mergeId`, load its staged source/generation records from the persistence adapter, and pass only those server-loaded records to the existing orchestrator.
- Reused `applyMergeResolutions` plus a Zod resolution-map parse for complete/valid resolution validation. Existing materialization and immutable-record-before-head-CAS logic remains the single commit path; incomplete, stale, malformed, and storage-failed finalizations leave the current head authoritative.
- Derived incoming operation count from the staged generation preview because the public finalization request intentionally carries only the merge ID, base revision, and resolutions. Capability authorization and mutation request-boundary work remain task `4.8`.

## Task 4.7

- Kept project deletion as a thin API/router adapter over the existing revision-checked `ProjectOrchestrator.delete` tombstone path; stored revisions and cleanup behavior remain at the persistence/lifecycle boundaries, and bearer capability request authorization remains task `4.8`.
- Implemented legacy import by calling the existing authenticated, expiry-aware `DocsPersistenceAdapter.retrieve` path, then explicitly creating a separate project from its accepted bundled source. The legacy record is never deleted, rewritten, or extended; failed legacy reads return typed project failures before project persistence is touched.

## Task 4.8

- Kept bearer authorization at the project API boundary: `openOwner`, edit saves, replacement preparation/finalization, and deletion read the live head and verify the bearer token against its stored SHA-256 digest before any generation or mutation work. Creation keeps its one-time capability return, and explicit legacy import keeps the existing legacy access-token authority without inventing a project token for a project that does not yet exist.
- Passed only the parsed `Authorization: Bearer` value through the existing per-request oRPC handler options; tokens remain absent from request bodies, projections, and typed failures. Unknown, missing, deleted, or invalid project capabilities return the fixed redacted `project_mutation_failed` issue.
- Isolated project-private route paths behind same-origin checks, JSON content-type checks for mutations, and exact-origin CORS headers. Public project reads and legacy open/delete paths retain their existing wildcard/read behavior.
- Reused the task 2.4 centralized upload/edit/materialization limits through the existing upload and orchestrator validators; added regression coverage proving an oversized authorized edit is rejected before the head changes. No second request-limit constant was introduced at the route layer.

## Task 4.9

- Kept task `4.9` test-only: extended the existing project contract and local-persistence API integration specs instead of adding a second harness or changing runtime behavior.
- Used actual project API responses as the contract fixtures, so every procedure's success and failure union is parsed at the same boundary that returns it; exact route metadata remains asserted separately in the contract spec.
- Used a test-only conditional-head failure adapter to prove finalization leaves the prior head, public projection, and resumable draft authoritative, then succeeds after storage recovers. No production failure hook or new abstraction was added.
- Kept invalid replacement assertions at both public and owner projections so source/artifact/private-field isolation is verified without inspecting storage internals as a second source of truth.

## Task 5.1

- Kept the legacy `remembered-docs-cookie.ts` and its callers unchanged for `/[doc-id]` records; new project browser state has a separate `specemit_recent_projects` local-storage key so the transition does not change legacy expiry or authorization behavior.
- Used one versioned `{ version: 1, entries }` payload with `{ projectId, editToken, displayTitle, updatedAt }` entries. Entries retain list order as last remembered/refreshed, deduplicate by project ID, and never expire based on `updatedAt`.
- Made storage access injectable and failure-safe for SSR, privacy-mode, and malformed local state. `forgetRecentProject`, `deleteRecentProject`, and `clearRecentProjects` only mutate local storage; cloud deletion remains an API/UI concern for task 5.2.

## Task 5.2

- Kept local forget/delete/clear operations free of cloud calls; the regression uses a fetch trap to protect that boundary.
- Tested local removal after the existing typed project-delete API succeeds, while a stale cloud delete leaves the recent entry intact. The later project route can reuse this success-only sequence without changing the local helper contract.

## Task 5.3

- Kept the current generated reader as the session boundary: generation succeeds into the reducer before the durable project request runs, so a failed project persistence attempt does not clear usable generated output.
- Added one client-side project activation helper that requires the committed create response's first revision, writes the new local recent-project reference, then navigates to the encoded project route. Failed or non-initial responses have no local-storage or navigation side effects.
- Kept project loading, owner authorization, route states, editing, and later upload/demo rollout work for tasks `5.4+` and `8.5`.

## Task 5.4

- Kept `/projects/[project-id]` as a server route wrapper plus one client loader so the route receives the dynamic segment in the existing Next App Router pattern and performs public loading in the browser through `docs.projects.getPublic`.
- Reused `GeneratedDocsLoadedView` through a small public projection-to-session adapter. The adapter carries only public docs artifacts/preview/navigation, uses a non-source public document summary for the reader header, and leaves the private API Reference/source/code fields empty.
- Added a `publicOnly` reader mode instead of duplicating the generated docs surface. It hides SDK/API Reference tabs and downloads while preserving docs page navigation; owner projection/access controls remain task `5.5`.
- Mapped typed public read reasons to fixed safe UI states and never rendered returned issue messages. Invalid IDs are handled before the request; not-found maps to unavailable, while deleted and corrupted remain distinct.
- Browser verification was attempted against the local route. The route compiled and returned HTTP 200 initially, but the existing missing oRPC/docs-generation dependencies made the public request return 500; this is recorded as the known baseline rather than pulling dependency repair into task `5.4`.

## Task 5.5

- Kept owner opening as a second request after the public projection succeeds. A matching local entry supplies only the bearer candidate; `openOwner` must return a successful, same-project projection before owner data is adopted.
- Reused the existing `GeneratedDocsLoadedView` `publicOnly` boundary. Public sessions retain docs-only artifacts and controls; authorized owner sessions add the server-projected SDK artifacts, API Reference input, file navigation, and source summary without exposing the edit token.
- Kept all copy-link/import/delete/forget/edit/replacement actions deferred to their explicitly bounded later tasks. Owner authorization failure is intentionally silent at the UI state boundary and falls back to public docs.

## Task 5.6

- Reused `projectPath` and the existing reader sidebar action slot instead of adding a project-header surface or a new UI dependency. Native Clipboard, `history.replaceState`, and `window.confirm` provide the requested browser interactions.
- Treat the edit fragment as exactly one `edit` parameter with a base64url-like capability of at least 32 characters. Import happens only after public loading succeeds to avoid creating a false recent entry for an unavailable project; the fragment is stripped before the public request and ordinary document hashes are preserved.
- Keep Forget strictly local and downgrade an authorized reader to the public projection immediately. Delete is a separate confirmed bearer API operation and removes local capability only after a successful response for the same project; the in-flight owner response also rechecks local storage so Forget cannot restore owner access.

## Task 5.7

- Kept the legacy remembered-docs section, copy, cookie, and callers unchanged. Added a separate durable-project landing section so new local-storage semantics do not rewrite legacy saved-record behavior.
- Read the versioned `specemit_recent_projects` helper after client mount and derive public list rows through `projectPath`, projecting out `editToken` before rendering. The list contains public project links only and never places edit capability in visible text, normal paths, or queries.
- Explained that project links are public-readable, edit capability lives only in this browser, clearing browser storage permanently loses edit access while public reading may remain, and cloud projects do not expire solely with time. The landing list performs no cloud deletion or automatic cleanup.

## Task 5.8

- Kept coverage in the existing Bun specs and pure client-state boundaries; no React test renderer, browser harness, or new dependency was added for behavior already exposed by the route/session/storage helpers.
- Added explicit public-success-gated fragment import/removal coverage, invalid/missing capability fallback, owner projection token non-leakage, multi-project public link projection, local Forget/delete sequencing, and storage clearing that leaves the public projection readable.
- Kept this unit test-only. Runtime authorization, fragment handling, local storage, and reader behavior remain implemented by the already-verified 5.1–5.7 boundaries.

## Task 6.1

- Pinned `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/markdown`, and `@tiptap/extension-link` to exact compatible version `3.30.1`; StarterKit supplies the approved basic nodes and Link is the only direct minimal extension.
- Kept collaboration, comments, image, table, CMS, and other speculative packages out of the direct dependency set. `prosemirror-tables` remains only the transitive package required by `@tiptap/pm`; no Tiptap table extension was added.
- Repaired Bun's package-add lock churn by preserving the existing stale workspace resolutions and adding only the exact Tiptap support graph plus the already-pending `aws4fetch` resolution.

## Task 6.2

- Kept the editor boundary beside the existing upload-demo surface and made the stored value remain normalized Markdown; Tiptap JSON is only the transient visual editing representation.
- Reused the existing project Markdown validator before parsing and after serialization, then added a small JSON allowlist for paragraphs, emphasis, strong text, safe links, inline/code blocks, blockquotes, and ordered/unordered lists. Raw HTML, unsafe link protocols, unsupported marks/nodes, images, tables, and MDX-like syntax are rejected at this field boundary.
- Used one constrained extension factory for the pure Markdown manager and the React field. The field exposes only accessible controls for the approved subset; title/scalar/provenance/source/view-edit/save/conflict behavior remains in later tasks.

## Task 6.3

- Kept title and summary as native controlled text inputs and reused the task 6.2 Markdown field for all rich editable kinds, including developer prose; View/Edit integration and persistence remain task 6.4+ behavior.
- Made source inspection a pure projection over node IDs, kinds, source operation IDs, and derived provenance. Each operation retains field-level provenance and is labeled `mixed` when generated and developer fields coexist; source-less prose uses a neutral `project` bucket rather than an invented operation source.
- Kept generated structural nodes out of the editable control component so method/path/schema/security/examples/SDK content remains read-only for the later page integration.

## Task 6.4

- Added a small owner-only `editableDocumentation` projection from `resolveProjectDocumentation`, filtering generated structural nodes while preserving resolved Markdown and per-field provenance for task 6.3 controls. The public projection and public session shape remain docs-only.
- Reused the existing selected-page reader surface for View/Edit. Edit mode renders supported controls and the source inspector above the existing rendered artifact, with an explicit generated-structure read-only boundary; save/cancel/dirty and block mutations remain later tasks.

## Task 6.5

- Kept developer-prose mutations in the existing selected-page Edit surface and pure controls core; no new dependency, persistence shape, or save behavior was added before task 6.6.
- Used `page:<page>/custom:<id>` with a secure UUID suffix for new blocks and kept insertion-point metadata separate, so editing or moving a block never changes its stable semantic ID.
- Allowed only page-local points at the start, after an existing supported human-authored field, or at the end. Generated structure nodes are not exposed as insertion targets, so movement cannot make structural API/SDK facts editable.

## Task 6.6

- Reused the existing `saveProjectEdits` contract rather than adding a second persistence endpoint or a client-side content store. The selected-page draft emits changed editable fields, current developer-prose block values, and nulls for deleted blocks; other pages remain untouched by the sparse patch.
- Kept insertion-point metadata local to the task 6.5 draft. Stable prose IDs and content are sent through the existing patch shape; placement persistence would require a separate contract/storage decision and is not part of task `6.6`.
- Made the project route the commit boundary: only a successful save response updates the owner/public projections and recent-project metadata. Failed saves leave the local draft and server revision unchanged from the UI's perspective; stale reload/reapply remains task `6.7`.
- Used native `beforeunload` and explicit Save/Cancel controls. No autosave, draft storage, new dependency, or browser-specific confirmation abstraction was added.

## Task 6.7

- Reused the existing `openOwner` read for stale recovery instead of adding a refresh endpoint. Reload only replaces the browser's owner projection/session; the rejected cloud write remains rejected and the newer head stays authoritative.
- Reapplied the sparse rejected patch against the freshly loaded page, retaining local developer-prose deletion/content/insertion metadata where possible while allowing unrelated newer cloud fields to remain current. Reapply stops before persistence so the existing explicit Save remains the commit boundary.
- Removed the project revision from the reader remount key and added a narrow session-replacement action so reload/reapply can keep the selected page and Edit mode without resetting the local draft state.

## Task 6.8

- Kept UI coverage in the existing Bun specs and pure client-state seams. A small save-state/recovery projection centralizes the visible sync labels and Reload current/Reapply draft actions without adding a React renderer or dependency.
- Reused the existing project API integration fixture to assert Developer provenance after a successful save and that ordinary failed/stale saves leave the newer public projection authoritative. Route-state coverage verifies reload revision adoption while preserving the selected docs page and public-only docs boundaries.

## Task 7.1

- Reused the existing generated-docs sidebar action slot and `prepareReplacement` API/client contract. A native file input plus the existing extension/size helpers is sufficient; no upload component, dependency, or replacement-specific session state was added.
- Took `baseRevision` from the displayed project `publicView.revision` at upload start. Failed or pending preparation leaves the local reader/session untouched; committed preparation updates the owner projection/session, while conflict preparation stores only the pending owner draft and keeps the current docs visible until the later conflict-workspace tasks.

## Task 7.2

- Reused the existing `prepareReplacement` `merge.automaticDecisions` response and sidebar action slot. A pure route helper is enough to classify committed incoming values against the current owner projection; no response/schema or summary persistence field was added.
- Kept the summary owner-only and committed-only. Failed uploads, staged conflicts, public sessions, and the current reader/session projection do not gain new state or UI; the later conflict workspace remains task `7.3+`.

## Task 7.3

- Reused the existing `pendingMerge.conflicts` projection and generated-docs content surface. A small pure conflict model supplies conflict labels, semantic changed flags, unresolved count, and Home/End/Arrow navigation without adding API or persistence state.
- Kept the workspace owner-only and read-only. It shows the staged current/incoming values and provenance while the existing current reader/session and public revision remain authoritative; choices, custom edits, bulk actions, and finalization remain tasks `7.4+`.

## Task 7.4

- Reused the existing `MergeResolution` action union and pending conflict IDs. A small pure choice map restricts changed values and identity conflicts to `keep-current`/`use-incoming`, and operation deletions to `keep-current`/`delete`; invalid combinations are rejected before local state changes.
- Kept choices owner-only and local to the conflict workspace, resetting them when the pending merge ID changes. Native buttons provide accessible pressed state and the local unresolved count; no API call, persistence field, public projection, current revision, or finalization path was changed.

## Task 7.5

- Reused the existing `MergeResolution` `custom-edit` branch and `MarkdownFieldEditor`. Non-deletion conflicts seed a local custom draft from current content (then incoming content), update the resolution map by conflict ID, and display Developer provenance; operation deletions remain limited to Keep current/Delete because custom Markdown cannot resolve an operation-level removal.
- Kept custom resolutions owner-only and local to the conflict workspace. The current reader/session, public revision, pending merge projection, and authoritative server state are unchanged until a later finalization task.

## Task 7.6

- Reused the existing local conflict resolution map and native `window.confirm`. Bulk actions fill only unresolved conflict IDs, preserve earlier per-conflict/custom choices, and map Use incoming for removed operations to the existing `delete` resolution.
- Kept automatic non-conflicting merge decisions outside the local conflict map and unchanged. The bulk buttons remain inside the owner-only workspace; no API, pending draft, current reader/session, public revision, or finalization state changed.

## Task 7.7

- Reused the existing typed `finalizeReplacement` API/orchestration contract and committed-project response shape. The client validates the exact conflict ID/action set, submits the pending draft base revision and complete map once, and reuses the existing saved-project projection update on success.
- Kept resolution choices local until a typed finalization success. Failure issues are rendered in the owner workspace while the map, current reader/session, public revision, and pending merge remain unchanged; reload/resume and stale-finalization recovery remain task 7.8.

## Task 7.8

- Cleared `pendingMergeKey` whenever a newer save or conflict-free replacement commits because a draft based on the prior revision cannot remain resumable after the head advances.
- Kept `ProjectOrchestrator.read` read-only for stale pending keys: it projects the validated current revision and omits only the invalidated draft, while `resumePendingMerge` remains strict and rejects stale drafts.
- Loaded the immutable merge draft by `mergeId` during finalization so the orchestration layer can perform the current-head revision check and return `project_revision_conflict` instead of losing the draft behind a read projection.
- Retained local conflict choices after stale finalization and made reload explicit and owner-only; a successful owner reload replaces the projection/session, while public readers continue to use the last committed head.

## Task 7.9

- Reused the existing pure conflict route-state seams for UI coverage because the repository has no React renderer/testing-library dependency; no new test dependency or production test harness was added.
- Kept integration coverage focused on the existing project API boundary: parameterized value resolutions prove Keep current, Use incoming, and Custom edit each produce one synchronized revision with the expected provenance while the existing operation-deletion, bulk, incomplete, reload/resume, stale-head, and storage-failure tests remain authoritative for those branches.

## Task 8.1

- Kept the legacy transition implementation unchanged after tracing the existing `/[doc-id]` path, remembered cookie helpers, RPC procedures, and local persistence adapter. Added one end-to-end regression over the existing route/API/persistence seams to prove unexpired references reopen, retain their original expiry, delete, tombstone, and clear only their remembered cookie entry.

## Task 8.2

- Reused the existing `importLegacyProject` contract/API boundary: the saved-doc page exposes Copy to project only after a successful legacy open, requires native confirmation, sends the remembered access token and record ID with `confirm: true`, and activates the returned first project revision through the existing recent-project local-storage helper.
- Kept the legacy cookie and record untouched during copy. The route regression proves the copied project has independent generated content and public readability while the original record retains its expiry, can still be deleted, and remains tombstoned afterward.

## Task 8.3

- Kept `DOCS_STORAGE_PROFILE` as the legacy local/Supabase adapter selector and added independent `PROJECT_STORAGE_PROFILE` selection for local-development or R2 project persistence. Production can therefore retain Supabase legacy reads while `docs.projects` uses the existing signed R2 adapter.
- Reused the existing `R2_*` profile validation and credentials rather than duplicating configuration parsing. The project factory fails before adapter construction when R2 is selected without a valid private profile; local development remains the default when the project profile is unset.

## Task 8.4

- Added `PROJECT_ROLLOUT_ENABLED`, defaulting to enabled for the existing behavior and accepting explicit `0`, `false`, `off`, or `disabled` values to turn the rollout off. The resolved config is injected through the project RPC options and is also enforced by the shared project API functions so direct future upload/demo callers cannot bypass it.
- The disabled switch rejects project creation, visual saves, replacement preparation/finalization, and deletion before generation, authorization, or persistence. Public and authorized owner reads remain available, and `importLegacy` explicitly bypasses this new-project gate so a holder can still copy an existing legacy record without changing that legacy record.
- Rollback therefore leaves existing project heads, sources, generations, revisions, and R2 objects untouched; the typed failure contains only the safe `project_rollout_disabled` issue.

## Task 8.5

- Route the production upload and curated demo procedures through `createProjectFromUpload` whenever the rollout config is enabled. The existing project response is the verification gate: only a committed first revision is remembered and opened in the project route.
- Keep the response contract project-aware while retaining the legacy branch for explicit rollout rollback and existing `/[doc-id]` references. No new project reference is written to the legacy cookie, and the generated-docs upload flow no longer creates a legacy record before project creation.
- Keep legacy adapter injection for reads, delete, and explicit import, but assert the enabled upload/demo path through an isolated local adapter regression that counts legacy `create` calls.

## Task 8.6

- Use the repository README as the single operator-facing rollout runbook so deployment configuration and the existing local verification commands stay together; no new runtime config or deployment abstraction is needed.
- Document R2 project storage and Supabase legacy reads as separate profiles. The rollback procedure keeps both configured, disables project mutations with the existing switch, and never rewrites or removes R2 objects.
- Treat the existing 30-day legacy expiry as the minimum cleanup boundary. Removing the legacy adapter, cookie/UI path, and Supabase configuration belongs to a later dedicated cleanup change after usage metrics show the transition is complete.

## Task 8.7

- Reuse the existing legacy-transition, project API, and explicit-import tests instead of adding another persistence or browser harness; the current route and cookie lifecycle remain the compatibility boundary.
- Treat a project-shaped upload/demo response as project-only at the response boundary: it must expose the committed project reference, not legacy `rememberReference`/`recordId` fields, while the client stores its edit capability through recent-project local storage and navigates to `/projects/[project-id]`.
- Keep the legacy cookie as an independently seeded transition fixture and assert that successful project activation does not alter or receive its contents. This covers the no-cookie-write guarantee without changing the legacy cookie implementation.

## Task 9.1

- Reuse the existing `project-validation.ts` boundary and constrained Tiptap document checks rather than adding a second Markdown dependency or parser. The server lexical checks reject unsupported block syntax, HTML/MDX, images, malformed links, and unsafe protocols before project mutation.
- Validate custom merge edits in `applyMergeResolutions` and validate stored revision overrides in `ProjectOrchestrator.currentRevision`, so unsafe developer content cannot reach materialization or the public/owner projections through alternate mutation/read paths.
- Keep the generated-docs reader's trusted structural Markdown/MDX compatibility path, but make its inline link renderer deny unsafe unresolved URLs, render safe external links with fixed `target="_blank" rel="noreferrer noopener"`, and leave resolved project links as same-document navigation.

## Task 9.2

- Reuse `project-validation.ts` as the single limit registry, including the SDK-preview threshold, and use its shared OpenAPI upload cap in all project-aware request schemas. Keep the documented units explicit: UTF-8 bytes for byte limits and counts for node/block limits.
- Treat each serialized private project JSON record (`head`, `source`, `generation`, `revision`, or merge draft) as a 64 MiB UTF-8 object. The common serializer is the adapter defense, while orchestration preflight keeps multi-object mutations from partially writing before a later object fails.
- Map oversized stored objects to the safe `stored_object_too_large` validation issue. Do not expose the object kind, serialized size, storage key/path, or any underlying persistence details through the project API.

## Task 9.3

- Keep the one-time create/import edit-token response and intentional `#edit=` fragment as the only client-visible capability handoff. Public/owner reads, normal project URLs, local project projections, and mutation errors remain capability-free.
- Treat orchestration exception messages as internal diagnostics: preserve their typed reason code but use the existing generic project failure message at the API boundary. Redact the active bearer token from validation issue messages and paths before returning typed mutation failures.
- Do not add a logger or telemetry abstraction when the docs project path has no such sink. Remove raw R2 transport causes from typed storage errors instead, so an eventual error observer cannot accidentally receive lower-level credential-bearing details.

## Task 9.4

- Store a strict `{ schemaVersion, integrity, value }` envelope around each private project object rather than adding storage-only integrity fields to public/domain projections. Hash the exact serialized payload with SHA-256 and reject unsupported envelope versions, unknown envelope fields, mismatched hashes, and invalid inner schemas before callers receive a record.
- Keep corruption handling read-only: adapters throw typed corruption, orchestration/API return `project_corrupted`, and no reader attempts repair or fallback rendering. Canonical head pointers are checked against the project key layout at the persistence boundary.

## Task 9.5

- Reuse the existing README rollout runbook for provider-specific edge configuration because this repository has no committed hosting/WAF provider config. Define concrete IP/project buckets and safe `429` behavior there rather than adding a deployment dependency or pretending an in-process counter is globally effective.
- Keep the application boundary provider-neutral: an optional host rate-limit decision returns the same strict `project_rate_limited` failure, `Retry-After`, and `no-store` headers for edge adapters/tests. Do not use bearer tokens as rate-limit keys or expose request/storage details.

## Task 9.6

- Reuse the existing project API, request-boundary, validation, projection, and R2 adapter tests as the security regression owners; no production code or dependency is needed for this test-only unit.
- Assert public/owner separation and capability failures at the API boundary, unsafe/oversized edits before head changes, oversized unauthenticated uploads through the RPC envelope, and malformed R2 payloads as typed corruption without returning source or generated-code data.

## Task 10.1

- Use the project-specific generator, domain, persistence, contract, API, UI, integration, legacy, and security specs as the task verification matrix. Two older root contract tests still assert the pre-project `docs` procedure-key list and therefore fail only because the current router correctly includes `projects`; preserve those unrelated stale expectations for a dedicated compatibility cleanup rather than changing them in this verification unit.

## Task 10.2

- Treat the full React Doctor error and six remaining project-style Prettier warnings as baselines only after reproducing them against unchanged `HEAD` code; fix formatting only in change-owned files whose current content was not clean, and do not refactor unrelated component diagnostics or add the unavailable tool as a dependency.
