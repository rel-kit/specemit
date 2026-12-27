## Context

See `proposal.md` for motivation and `specs/editable-generated-docs/spec.md` for the behavior contract.

The current upload path already exposes most of the raw material this change needs:

- `packages/sdk-generator` produces generated SDK/docs artifacts, an operation-to-artifact index, and `RenderedDocumentationPreview` pages containing structured overview and operation data.
- `apps/docs/server/api/upload-docs.ts` validates an OpenAPI upload, runs the generator, creates a rendered preview, and persists the original source plus the generated snapshot.
- `DocsPersistenceAdapter` has local-filesystem and Supabase implementations. A record stores all generated artifacts and preview data, is authorized by a browser-held access token, and expires after 30 days.
- The browser remembers at most five records in `specemit_remembered_docs`, and `apps/docs/app/[doc-id]` requires that cookie before reopening one.
- `GeneratedDocsLoadedView` already renders Docs, Code, and read-only API Reference views, but the docs reader parses the generated MDX artifact independently from the structured preview.

The main architectural gap is therefore not a missing CMS. It is a missing canonical project model: the generator and preview currently emit two representations, persistence stores a finished snapshot, and there is no stable semantic unit on which to record an override or perform a three-way merge.

The implementation remains a Bun + TypeScript project and keeps all public behavior in Next.js route handlers. Cloudflare R2 is used through its private S3-compatible API; R2 provides strongly consistent object reads/writes, while conditional `PutObject` operations provide the compare-and-swap needed to reject stale saves ([consistency](https://developers.cloudflare.com/r2/reference/consistency/), [S3 conditional operations](https://developers.cloudflare.com/r2/api/s3/api/)).

```mermaid
flowchart LR
  Browser["Project page"] -->|"read/inline edit/upload"| API["Next.js project API"]
  API --> Generator["SDK generator\nDocumentationModel"]
  API --> Merge["Override + three-way merge"]
  Generator --> Merge
  Merge --> Revision["Immutable source, generation,\nrevision, or merge object"]
  Revision --> R2["Private R2 project prefix"]
  API -->|"conditional head update"| R2
  R2 -->|"current head + revision"| API
```

## Goals / Non-Goals

**Goals:**

- Introduce one versioned project contract that later API consumers can read without becoming storage writers.
- Preserve user-edited documentation artifacts across generator runs with deterministic, testable three-way merge rules.
- Keep the accepted OpenAPI source and generated SDK/code authoritative and visibly separate from user-authored documentation.
- Make each committed revision recoverable and prevent stale-tab overwrites without introducing a database or coordination service.
- Provide link-based public reading and capability-based editing without user accounts.
- Reuse the current upload, generator, docs reader, and oRPC boundaries where they already fit.

**Non-Goals:**

- No general-purpose CMS, database-backed content workflow, roles, comments, approvals, or individual author identities.
- No simultaneous multiplayer editing, cursor presence, CRDT, WebSocket, Durable Object, or Yjs integration. Shared edit-capability holders collaborate through revision checks and explicit reload/reapply behavior.
- No raw Markdown source editor and no arbitrary HTML or executable MDX.
- No editing of the accepted OpenAPI source, generated SDK/code artifacts, or API Reference input.
- No project-history browser, branching, rollback UI, or cross-project server-side search in this change.
- No Specemit SDK mutation endpoint, Postman converter, or MCP generator; those consume this contract later.

## Decisions

### 1. Use a generated baseline plus whole-document overrides as the source of truth

Each project revision references one immutable generator run and the complete materialized documentation artifact set. A sparse metadata map identifies which `.md` or `.mdx` artifacts differ from that generation; the edited bytes live only in the revision's content-addressed materialized artifact objects, not inside revision JSON or editor-specific JSON.

```ts
type ProjectRevision = {
  schemaVersion: 2
  projectId: string
  revision: number
  revisionId: string
  generationId: string
  documentOverrides: Record<ArtifactPath, ProjectDocumentOverride>
  materializedDocs: ProjectArtifactReference[]
  navigation: RenderedDocsNavItem[]
  createdAt: string
}

type ProjectDocumentOverride = {
  baseHash: string
  updatedAt: string
}
```

The immutable generation record owns the accepted source reference, generator/config identity, SDK artifacts, generated documentation baseline, preview facts, and generated documentation artifacts. The current resolved documentation is always:

```text
generated artifact set + user-edited materialized document artifacts
```

Document authorship and edit time are derived, not duplicated:

- no override for a document path -> `author: "sdk"` and the generation time;
- an override -> `author: "user"` and the override update time;
- saving the exact generated artifact removes the redundant override;
- selecting incoming during reconciliation removes an override when the incoming artifact is used unchanged;
- keeping current or custom editing produces or retains an override.

Every materialized Markdown/MDX body is stored with the revision for viewing, download, and integrity checks. Mutations address one existing documentation artifact path and replace its complete rendered-document body; JSON metadata files and SDK/code artifacts remain ineligible.

Alternative considered: retain semantic title/summary/description overrides. Rejected after product review because it prevents owners from correcting the rest of a generated document and makes the visible page disagree with the editor's scope.

Alternative considered: store Tiptap JSON as canonical. Rejected because generator imports and future SDK clients should not depend on an editor-specific schema.

### 2. Make the generator emit one stable structured documentation model

Refactor the existing preview/artifact path just enough for both outputs to consume one pure `DocumentationModel`:

```ts
type DocumentationModel = {
  pages: DocumentationPage[]
  navigation: RenderedDocsNavItem[]
}

type DocumentationNode = {
  id: DocNodeId
  kind: 'title' | 'summary' | 'description' | 'generated-structure'
  editable: boolean
  markdown: string
  sourceOperationIds: string[]
}
```

The existing `createDocumentationArtifacts` and `createRenderedDocsPreview` paths should build from this model rather than separately deriving prose. A pure materializer applies overrides and emits the same Markdown/MDX layout that the generator emits today.

Stable IDs use semantic identity:

- overview: `page:overview/{title|summary|description}`;
- tag: `page:tag:<normalized-tag>/description`;
- operation page: `page:operation:<operation-key>/{title|summary|description}`;
- parameter, request-body, response, schema, security, example, SDK-snippet, table, and code-block content remains part of generated structure and never receives an editable ID.

An operation key uses a unique source `operationId` first. When none is usable, it uses uppercase method plus normalized path. Duplicate or ambiguous identities are never assigned an editable semantic ID; an existing user override that can no longer map safely becomes an explicit conflict instead of a heuristic guess.

Generated structure nodes retain method, path, schemas, examples, auth facts, SDK snippets, and tables needed by the renderer. They are stable render inputs but are not editable.

The generator's no-override path remains the compatibility oracle: existing fixture tests must prove identical paths and bytes before project work proceeds.

Alternative considered: parse the generated MDX back into an AST. Rejected because the generator already has source semantics before rendering, MDX round-tripping is lossy around custom constructs, and parsing output merely to recover information already present adds failure modes.

### 3. Use Tiptap as one complete visual document editor

Use the pinned compatible versions of `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/markdown`, and the official `@tiptap/extension-table`. The selected rendered page exposes one accessible **Edit document** action; activation replaces that page with one Tiptap surface and document-scoped Save/Cancel controls.

Keep the editing surface product-unbranded and visually aligned with Tiptap's Notion template: use a borderless centered writing canvas instead of a permanent toolbar/card, Tiptap's maintained React `BubbleMenu` for selections, and the pinned open-source `@tiptap/extension-drag-handle-react` for a block-aligned hover handle. The handle renders existing shadcn add/options controls, targets the exact top-level block before applying menu commands, and supports native drag reordering; keep `FloatingMenu` only as the empty-cursor fallback. Theme the controls through existing shadcn tokens. Render the same revision-safe Save/Cancel actions above and below the canvas. Do not import the paid Tiptap Cloud template or its unrelated collaboration and AI runtime.

The stored value remains normalized Markdown. Tiptap parses and serializes the complete rendered document body, including headings, paragraphs, emphasis, strong/strike text, safe links, inline and fenced code, blockquotes, lists, horizontal rules, and generated pipe tables. YAML frontmatter is preserved outside the visual surface and cannot be changed through this endpoint. Raw HTML, executable MDX, embedded scripts, and unsafe URLs remain excluded.

The official Tiptap Markdown package is currently marked beta and documents known round-trip limits, so the implementation pins exact versions and leaves representative full generated-document round-trip fixtures ([Tiptap Markdown](https://tiptap.dev/docs/editor/markdown)).

Alternative considered: native `contenteditable`. Rejected for rich descriptions because selection, paste normalization, lists, links, and deterministic serialization would become application code.

Alternative considered: a headless CMS. Rejected because there are no account, role, query, publishing-calendar, or editorial-workflow requirements, and a CMS would introduce a second canonical record that still would not solve generator-aware merging.

### 4. Separate public project identity from edit authority

Project creation generates:

- `projectId`: 128 random bits, base64url encoded; safe to place in `/projects/{projectId}` and share for link-readable docs;
- `editToken`: 256 random bits, base64url encoded; returned once to the creating client;
- `editTokenHash`: SHA-256 of the edit token, stored in the private project head and compared in constant time.

The bucket remains private. All reads and writes pass through the same-origin Next.js API:

- public read returns only resolved docs, public navigation, title, and current revision;
- owner read additionally returns source summary, SDK/code artifacts, API Reference input, edit metadata, and an active pending update;
- every mutation requires `Authorization: Bearer <editToken>` plus `projectId` and `baseRevision`.

The browser stores `{ projectId, editToken, displayTitle, updatedAt }` in a versioned `localStorage` list. It stores no project content as canonical state. Entries are deduplicated and ordered by last open/save; they do not expire. Forgetting an entry is local-only, while Delete project is a separate authorized cloud operation.

For intentional editor collaboration, **Copy edit link** places the token only in a URL fragment, for example `/projects/{id}#edit=<token>`. The receiving app validates and imports it into local storage, then immediately removes the fragment with `history.replaceState`. A normal **Copy public link** contains only the project ID. No token is placed in a path, query string, cookie, server log, or referrer.

Without authenticated identity, metadata intentionally records only **SDK** versus **User** plus the last edit time. It cannot honestly name individual people. Losing every copy of the edit capability is unrecoverable; the public link remains readable, but the system does not invent account recovery.

Alternative considered: use one secret project hash for both read and edit. Rejected because it makes public viewing grant write authority and makes a leaked viewer link destructive.

### 5. Store private immutable records in R2 and commit through one conditional head

Use one private R2 Standard bucket and one prefix per project:

```text
projects/{projectId}/head.json
projects/{projectId}/sources/{sourceId}.json
projects/{projectId}/generations/{generationId}.json
projects/{projectId}/revisions/{revisionId}.json
projects/{projectId}/updates/{updateId}.json
projects/{projectId}/artifacts/{sha256}/{artifactPath}
```

`head.json` is the only mutable object. It contains the schema version, token hash, public summary, current revision/revision object key, optional pending update key, updated timestamp, and optional deleted tombstone. Sources, generated artifact bodies, generations, revisions, and pending updates are immutable objects written with `If-None-Match: *`. Generation/revision/update JSON contains only validated metadata and object references; artifact bytes are never embedded in those records.

A mutation follows this order:

1. Read and schema-validate the current head and retain its ETag.
2. Authorize the edit token and confirm the requested `baseRevision`.
3. Validate and write any new immutable source, generation, merge, or revision objects.
4. Replace `head.json` with `If-Match: <read-etag>`.
5. Treat HTTP 412 as a typed revision conflict; the prior head remains authoritative.

The head pointer is the atomic visibility boundary. If a process fails before step 4, new immutable objects are unreachable staging data and the old project remains complete. A lifecycle/maintenance pass may remove unreferenced merge/staging objects after a conservative window; it must never expire a live head or referenced revision.

Use the small `aws4fetch` signer with native `fetch` and Web Crypto for the R2 adapter. It allows the required conditional headers without tying the Next.js app to a Cloudflare Worker binding, and Cloudflare documents it for R2's S3 API ([aws4fetch example](https://developers.cloudflare.com/r2/examples/aws/aws4fetch/)).

Alternatives considered:

- `Bun.S3Client`: ideal for basic R2 IO, but its documented write API does not expose the conditional headers required by this design.
- `@aws-sdk/client-s3`: fully capable but substantially larger than the small set of signed GET/PUT/DELETE requests needed here.
- Durable Objects or D1: unnecessary while projects need per-head compare-and-swap rather than cross-project querying, transactions, or realtime connection coordination.
- a public R2 bucket: rejected because public object access would expose private source, generated code, token hashes, and internal revision records and would bypass response projection/validation.

The existing local adapter remains for tests and development. It implements the same adapter contract with atomic temporary-file replacement and a process-local compare-and-swap guard; adapter contract tests run against it, while a credential-gated staging smoke test covers real R2 conditionals.

### 6. Keep all project operations in a versioned Next.js/oRPC contract

Add a `docs.projects` contract beside the existing docs procedures rather than introducing another service:

```text
docs.projects.create
docs.projects.getPublic
docs.projects.openOwner
docs.projects.saveEdits
docs.projects.prepareReplacement
docs.projects.readReplacementFile
docs.projects.finalizeReplacement
docs.projects.discardReplacement
docs.projects.delete
docs.projects.importLegacy
```

Important request/response shapes:

- `create`: accepted upload input -> `{ projectId, editToken, revision, publicView, ownerView }`;
- `getPublic`: project ID -> public resolved docs projection;
- `openOwner`: project ID + bearer capability -> owner projection and resumable pending update;
- `saveEdits`: project ID + bearer capability + base revision + one documentation artifact path/complete Markdown value -> committed revision or typed stale/validation/storage failure;
- `prepareReplacement`: source upload + capability + base revision -> persisted `PendingProjectUpdate` for every valid upload, including conflict-free updates;
- `readReplacementFile`: update ID + artifact path + capability -> current/staged file bodies for one selected diff;
- `finalizeReplacement`: update ID + base revision + conflict-resolution map -> committed revision or typed incomplete/stale failure;
- `discardReplacement`: update ID + base revision + capability -> current owner projection with no pending update;
- `delete`: project ID + capability + base revision -> tombstoned head and best-effort object cleanup;
- `importLegacy`: current legacy reference + confirmation -> a new project; the old record is untouched.

All schemas remain local to `apps/docs/server/api/contract`. The server projects stored internal records into distinct public/owner responses; stored R2 JSON is never returned wholesale. Future Specemit SDK support calls these contracts and never receives bucket credentials.

The current wildcard RPC CORS behavior is not reused for mutations. Project mutation procedures require same-origin requests, a bearer edit capability, valid content type, request limits, and origin checks. Public read may remain cacheable at the Next.js boundary using the project revision as its ETag, but R2 head reads themselves bypass public cache so a successful save is immediately visible.

### 7. Reconcile user-edited document artifacts with a three-way merge

The merge function takes three maps keyed by documentation artifact path:

```text
base     = previous generated document artifacts
current  = current revision's materialized document artifacts
incoming = newly generated document artifacts
```

It returns automatic decisions, conflicts, and a proposed document-override map. Values are compared after deterministic line-ending normalization; whitespace inside prose, tables, and code remains significant.

| Base/current/incoming state                   | Result                                       |
| --------------------------------------------- | -------------------------------------------- |
| `current == base`, incoming changed           | Accept incoming as SDK                       |
| current changed, `incoming == base`           | Keep current document as User                |
| `current == incoming`                         | Accept once; retain User metadata            |
| current and incoming changed differently      | Document conflict                            |
| incoming-only document path                   | Add as SDK                                   |
| document removed incoming, current unedited   | Remove automatically                         |
| document removed incoming, current overridden | Conflict: keep a retained note versus delete |

The accepted OpenAPI source and all SDK/code artifacts always come from incoming generation and never conflict with document edits. Paths compare directly, so a path change remains a delete plus add. If an overridden document is deleted, keeping it creates a clearly labelled retained documentation note while the deleted source operation and SDK/code structures remain deleted.

`PendingProjectUpdate` stores its base revision, incoming generation/source references, every changed source/artifact path, automatic decisions, document conflict metadata, and annotations. Artifact bodies remain in their content-addressed objects rather than pending-update JSON. Every valid preparation conditionally records its key in the project head without advancing the public revision. Owner open can resume it, public read ignores it, and document saves or another replacement are rejected until Apply or Discard. Resolution choices remain client state and are submitted together at finalization rather than mutating the pending object.

Non-conflicting decisions are applied directly to the staged preview, but even conflict-free replacements require explicit Apply. Finalization reruns authorization, schema validation, resolution completeness, materialization, and head compare-and-swap. Discard conditionally clears the pending pointer and leaves the published revision unchanged.

Alternative considered: two-way current-versus-incoming diff. Rejected because it cannot tell a user override from an old SDK value and therefore either loses edits or reports every upstream change as a conflict.

### 8. Keep reading, inline editing, and update review in one project route

Use `/projects/[project-id]` for new projects and retain `/[doc-id]` for legacy records during the transition.

The project route keeps the existing generated docs reader, Code/API Reference owner tabs, source actions, and project controls. The selected Markdown/MDX page has one document-level edit action without changing the rest of the project route. All visitors can inspect SDK/User and last-edited metadata; only a server-authorized owner sees Edit document and Save/Cancel controls.

Pending updates open a review workspace built with pinned `@pierre/diffs@1.3.5`. Reuse stable `MultiFileDiff`, virtualization, and line annotations for split/unified rendering, folding, syntax highlighting, and semantic conflict placement. Use pinned `node-diff3@3.2.1` for server-side three-way document reconciliation so non-overlapping owner and SDK edits merge automatically. Reuse `@specemit/ui` FileTree, Resizable/Sheet/ScrollArea, Button/ButtonGroup, Badge, RadioGroup, Alert, Tooltip, and the existing Markdown editor for application controls. Do not use Pierre's experimental editor, worker, or merge-conflict component and do not maintain a parallel line-diff or three-way-merge algorithm.

The workspace loads one selected current/staged file at a time, covers the raw OpenAPI source and every generated artifact, and compares paths directly (path changes are delete/add). Desktop defaults to split columns; narrow screens use unified layout and a Sheet file navigator. Package theme hooks map to the existing shadcn CSS variables rather than copying or forking package CSS.

Public visitors receive only the public docs projection and can inspect SDK/User metadata. Owner controls are enabled by the locally stored edit capability only after `openOwner` succeeds; rendering never treats possession of local state alone as authorization.

The landing recent-project list moves from the five-entry cookie to local storage. New project creation writes the reference only after the server returns a committed head. Failed persistence leaves the generated current session usable but does not add a false recent-project entry.

### 9. Validate rich content and project payloads at every boundary

Use Zod schemas for external requests, stored heads, generations, revisions, pending updates, and public/owner responses. Reject incompatible `schemaVersion` values rather than partially interpreting them.

Rich content is constrained both client- and server-side:

- parse/serialize the supported full generated-document Markdown schema;
- reject raw HTML and MDX constructs;
- allow only `http:`, `https:`, and `mailto:` links, adding safe link attributes in rendered output;
- render through typed React components, never `dangerouslySetInnerHTML`;
- cap the single-document edit payload and final materialized docs size;
- reuse the existing 50 MiB OpenAPI upload cap and all current source validation;
- recompute content hashes on the server rather than trusting client hashes.

The edit token is redacted from errors/logs. Token checks use constant-time byte comparison. Unknown project IDs and invalid edit tokens return equivalently terse mutation failures. Edge rate limits cover project creation by client/IP and mutation attempts by project/IP; storage credentials are bucket-scoped and server-only.

### 10. Test the pure contracts before the UI

Verification is layered so failures identify the owning boundary:

1. Generator fixture tests prove stable node IDs and exact no-override artifact parity for representative OpenAPI 3.0/3.1 inputs.
2. Pure merge table tests cover every row above, operation identity fallback, ambiguous identities, deletions with overrides, custom conflict resolutions, and authorship outcomes.
3. Materialization tests prove baseline + document overrides -> exact resolved Markdown/MDX artifacts and reject invalid paths/content.
4. Persistence adapter contract tests cover create/read/CAS conflict/draft/finalize/delete/corruption against local storage; a staging R2 smoke test proves ETag conditionals.
5. API contract/integration tests cover public projection, bearer authorization, stale revisions, replacement staging, atomic finalization, limits, and safe failures.
6. UI state tests cover recent projects, full-document edit/save/cancel, lost capability, bulk conflict resolution, incomplete submission, and stale-draft recovery.
7. `agent-browser` verifies desktop/mobile Edit document, full-page Tiptap editing, document Save/Cancel, reopen after reload, public restrictions, split/unified file review, bulk actions, Apply/Discard, and no console/network errors. All started services and browser sessions are cleaned up.

## Risks / Trade-offs

- Stable semantic IDs can still break when an upstream author changes both operation ID and method/path → surface an explicit delete/add or ambiguous conflict; do not use fuzzy matching.
- A bearer edit capability can be shared or stolen and there is no account recovery → keep it out of ordinary URLs/logs, use fragment-only import, scope it to one project, support deletion, and state the limitation in UI copy.
- Public link-readable docs may contain prose the project owner did not intend to publish → make public visibility explicit at creation and never include source, code artifacts, or token metadata in the public projection.
- R2 is atomic per object, not across the whole prefix → immutable payloads plus one conditional head make partial writes unreachable; retain the previous head until commit succeeds.
- Failed/stale writes can leave unreachable immutable objects → place draft/staging objects under identifiable keys and clean only objects not referenced by a live head/draft after a conservative window.
- Repeated visual edits create immutable revisions and storage growth → keep revisions compact by referencing immutable generation/source records; add pruning/history policy only after usage data proves it necessary.
- Tiptap Markdown is beta → pin exact versions, preserve frontmatter outside the editor, disallow executable syntax, and require generated-document parse/serialize round-trip fixtures before upgrades.
- The current docs reader is large and contains its own Markdown parser → introduce semantic editing beside existing rendering first; refactor only the duplicated model/materialization seam needed for correctness.
- Without realtime coordination, two collaborators can edit concurrently and one will receive a stale-revision response → preserve the rejected draft and offer reload/reapply; add CRDT/Realtime only when simultaneous co-editing is an observed requirement.
- Unauthenticated project creation can be abused for storage → keep the bucket private, enforce edge rate limits and strict request/project sizes, monitor R2 usage, and retain authorized project deletion.
- A new spec may legitimately delete an operation with valuable overridden prose → require an explicit keep-as-retained-note/delete resolution.
- Legacy and project paths coexist for one window → keep contracts and UI labels distinct, stop writing new legacy records, and remove the legacy adapter only in a later cleanup after the maximum old expiry has passed.

## Migration Plan

1. Add the shared documentation model and stable node identities inside `packages/sdk-generator`; prove direct generated output parity before exposing project behavior.
2. Add project schemas, pure override/materialization/merge logic, the storage adapter contract, and local adapter tests without changing the current upload UI.
3. Provision a private R2 Standard bucket with bucket-scoped credentials; add the `aws4fetch` R2 adapter and staging conditional-write smoke test. Keep bucket public access disabled.
4. Add `docs.projects` contracts and handlers behind a rollout switch. During this phase, current saved-docs writes remain the default and project creation is exercised only in tests/staging.
5. Add `/projects/[project-id]`, local recent-project state, public/owner projections, edit-link import, full-document Save/Cancel, and metadata inspection. Verify with `agent-browser` before enabling replacement uploads.
6. Add staged replacement preparation, pure reconciliation, persisted pending updates, Pierre split/unified file review, annotation controls, bulk actions, Apply/Discard, and atomic finalization; run the complete generator/API/UI regression set.
7. Switch successful new uploads/demos to project creation. Stop creating new Supabase saved records, but keep the existing `/[doc-id]` read/delete path and add **Copy to project** for unexpired records.
8. Observe storage errors, authorization failures, stale revisions, merge conflict rates, object growth, and public-view latency. Roll back by disabling project mutations/new creation while leaving schema-versioned R2 data intact and readable by the project deployment.
9. After at least the existing 30-day legacy expiry window, remove the legacy production adapter, cookie flow, Supabase dependency/configuration, and transition UI in a separate cleanup change. Never delete R2 project data as part of that cleanup.

Rollback never rewrites or downgrades stored project records. If a deployment cannot safely understand a newer `schemaVersion`, it serves an unavailable/upgrade-required state and leaves the objects untouched.
