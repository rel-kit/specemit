# Unified upload and API workspace: implementation correction

Status: unified workflow implemented and verified locally; live R2 staging remains an open acceptance gate.
Authority: the user's latest direction supersedes the earlier separate artifact
entry flow and the earlier Scalar exclusion. Existing generator, persistence,
ownership, security and verification requirements remain in force.

## 1. Required product flow

There is one primary upload on the homepage. Every supported input enters the same
pipeline, without asking the user to choose a converter or upload again:

```text
Home: upload an API specification or collection / choose a demo
                              |
                  Detect, validate and normalize
                              |
            Immutable canonical OpenAPI generation snapshot
                              |
          Generate documentation + SDK preview + API reference
                              |
                    One API project workspace
             Docs | SDK | API Reference | Tools & Exports
                              |
         OpenAPI JSON/YAML · Documentation · SDK · Postman
                     MCP server · Scalar reference
```

The homepage remains the entry point. The existing `/projects/:id` URL identifies
its generated workspace for refresh/reopen/share. This is one continuous workflow;
there is no separate product the user must visit to convert a collection.

Postman → OpenAPI is automatic and visible as an import stage. OpenAPI/Swagger
inputs are normalized directly. Docs open by default. Optional outputs are generated
on demand from the same contract; a failed optional output must not invalidate docs.

“Artifacts” remains an internal storage/domain term. Product navigation uses
**Tools & Exports**, with concrete actions such as **Download OpenAPI**, **Generate
MCP server**, and **Export Postman collection**.

## 2. Findings in the current repository

| Gap                                                       | Evidence                                                                                                    | Required correction                                                                                               |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Two starting points                                       | `apps/docs/app/page.tsx` links to `/artifacts`, which has its own file input                                | One homepage input; retire the standalone input flow                                                              |
| Tools feel separate from docs                             | `ProjectArtifactPanel` opens an Artifacts sheet from the owner reader                                       | Integrate tools/exports into the existing project workspace navigation                                            |
| Import is repeated on tool entry                          | `use-artifact-workflow.ts` serializes `projectDocument` and calls inspect                                   | Read the stored operation/diagnostic summary for that generation                                                  |
| Jobs convert source again                                 | `ProjectArtifactJobs.submit` copies original source; `artifactProgram` canonicalizes every request          | Project jobs reference the immutable canonical snapshot                                                           |
| Canonical contract is not a first-class generation record | `projectGenerationSchema` stores artifacts/baseline/source identity, without a canonical snapshot reference | Persist and verify the snapshot when a generation is created                                                      |
| Owner reference is recomputed                             | `ownerOpenApiReference` reparses original source on reads                                                   | Use the stored snapshot for new generations; retain a compatible legacy path                                      |
| SDK is shown as Code                                      | `generated-docs-experience.tsx` has Docs / Code / API Reference views                                       | Present SDK explicitly and retain the current code preview/download behavior                                      |
| Scalar is excluded by old requirements                    | Original sections 2, 4, 21 and 22 defer Scalar                                                              | Add the Scalar target under the latest user direction                                                             |
| Legacy/session paths can bypass project tools             | `useHomeUpload` supports both project and session responses                                                 | Use the same workspace renderer/capability model for both; provide an upgrade-to-project action without re-upload |

The existing converters, MCP emitters, deterministic ZIPs, job leases, owner tokens,
edit/replacement flows and shared UI are reused. This correction does not require
another app, database, account system or generator framework.

## 3. Supported input contract

| Input                                           | Ingestion behavior                                                                       |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| OpenAPI 3.0/3.1 JSON or YAML                    | Validate and semantically normalize to canonical 3.1                                     |
| Swagger 2.0 JSON or YAML                        | Upgrade through the existing adapter, validate and report limitations                    |
| Postman Collection v2.0/v2.1 JSON               | Import automatically, retain origin mappings, report inference and dropped behavior      |
| Demo from the existing catalog                  | Enter the same ingestion program as an upload                                            |
| Another format with a supported adapter         | Enter through the same boundary and produce the same validated canonical result          |
| Unsupported document/environment/arbitrary JSON | Identify the unsupported format and explain the supported inputs; do not guess endpoints |

“All types” means every actually supported source shares this interface. A standalone
JSON Schema describes data without API methods/paths; it cannot silently become a
complete REST contract. GraphQL, AsyncAPI, WSDL and additional formats require explicit
adapters and compatibility tests before being advertised as supported. The existing
JSON Schema/model generation capabilities remain available and must not be broken.

Keep the established byte/reference/depth limits and no-external-reference policy.
Errors name the detected source format and retain safe diagnostics/source pointers.
The repeated-Postman-request/no-saved-response regression remains required.

## 4. Canonical snapshot and ownership

1. Extend generator contracts with a versioned canonical snapshot: canonical document,
   canonical hash, original source hash/format/version, normalization version,
   provenance, operation identities/index and diagnostics. Reuse `CanonicalOpenApi`;
   avoid a second operation model.
2. Store the snapshot as an immutable content-addressed object through existing
   local/R2 storage. The project generation references its key/hash. A docs-only
   revision can reference the same generation and snapshot.
3. Introduce backward-compatible record readers before new writers. Existing records
   remain readable; do not rewrite them during public reads. Explicit regeneration
   can create the missing snapshot and a new generation for an old project.
4. New project creation and replacement staging normalize once, then pass the same
   canonical value to SDK/docs generation and persistence. Persist the snapshot
   before publishing the new head. Reuse current immutable-write/integrity rules.
5. Add an Effect program for outputs from an already canonicalized specification.
   Keep anonymous source-based REST programs as wrappers around ingestion plus that
   program. Keep `createClient` and existing API response adapters compatible.
6. Owner workspace procedures return the selected revision's available targets,
   operation summary, diagnostics and snapshot identity. Components never submit
   canonical JSON back as the authoritative project contract.
7. Project jobs pin project/revision/generation/snapshot identities. Workers load and
   integrity-check the snapshot; they do not rerun the Postman converter or upgrader.
   Unavailable normalizer/generator versions fail explicitly; no silent contract drift.
8. Cache keys include the canonical snapshot and raw/provenance identity where emitted,
   target/options/dependencies/templates and project/revision references. Reuse existing
   leased job state, fencing, retry, cancellation, authorization and cleanup rules.

Docs prose/overrides remain separate from executable API semantics. Docs exports use
materialized documentation. SDK, MCP, Postman and Scalar contract views use canonical
OpenAPI. Editing prose must not rewrite paths, schemas or security requirements.

## 5. One workspace and target behavior

Use the existing reader shell and project route. Extract only touched navigation and
workflow logic; do not rewrite the entire reader/editor.

| Workspace area/action     | Behavior                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Docs                      | Existing generated/editable documentation, conversion summary and warnings                                   |
| SDK                       | Existing generated code preview/download, language/client options and target-specific validation status      |
| API Reference             | Preserve the existing read-only reference and operation navigation                                           |
| Tools & Exports           | Target settings, compatibility, operation selection, generation, downloads and history within this workspace |
| Download OpenAPI          | Serialize JSON/YAML from the stored canonical document                                                       |
| Download documentation    | Export the selected revision's materialized docs, including accepted prose edits                             |
| Export Postman            | Convert the canonical snapshot with existing options/diagnostics                                             |
| Generate MCP              | Existing backend/transport/auth/selection options, from the snapshot                                         |
| Generate Scalar reference | Preview/download the Scalar reference project described below                                                |
| Synchronize Postman       | Upload the existing collection as a secondary input, compare with this revision, review and download         |
| History/progress          | Existing private history, cache status, cancellation/retry and durable progress presented under each target  |

The current operation index supplies the tools catalog and MCP selection. The app does
not automatically invoke upstream API operations. Generated server output is available
for users to run; generating it does not deploy or host it.

Initial import generates docs/reference and attempts the existing SDK preview. Preserve
the 10 MiB preview threshold and explicit SDK-unavailable status. Expensive optional
outputs use the existing background workflow and limits. If initial ingestion requires
background execution, show progress in this same home/workspace flow; persist its input
and ingestion state so refresh does not require another upload. This needs an explicit
job type: existing output jobs require an already-created project generation and cannot
be reused unchanged before that generation exists.

Default project-backed uploads retain their current edit-token ownership. When legacy
session-only mode is enabled, render the same workspace, show which durable capabilities
need saving, and promote its retained source/canonical result to a project without a
second upload. Persistence failure must not discard an otherwise usable docs preview.

## 6. Scalar target

Working interpretation of “Scalar server”: a runnable/downloadable Scalar API-reference
viewer, serving the generated OpenAPI. The user has been asked whether they instead mean
an executable mock API server. That choice affects this target, not the unified flow.

Scalar supports rendering an OpenAPI document through its HTML/JS integration and
configuration. A mock server is a separate capability. Sources:
[HTML integration](https://scalar.com/products/api-references/integrations/html-js),
[configuration](https://scalar.com/products/api-references/configuration),
[mock server](https://scalar.com/tools/mock-server/getting-started).

- Add the reference export adapter/template inside `packages/sdk-generator` and expose
  its browser-safe options/result contract separately from its server implementation.
- Choose and pin the compatible Scalar reference package during the compatibility task;
  verify its license and actual published bundle. Do not invent a version here.
- Generate a small Bun-served reference project with local OpenAPI and pinned/local
  viewer assets, README, scripts, compatibility report and the existing manifest/ZIP.
  Make it clear that this output contains the API definition.
- Reuse a lazy isolated Scalar preview inside the workspace. Preserve the existing
  API Reference; this is an additional output, not a replacement of the docs editor.
- Render safely with an iframe/CSP boundary as appropriate, test hostile descriptions,
  and disable document-supplied executable plugins/configuration. Do not proxy private
  requests through Scalar's public proxy or store credentials in the generated files.
- Disable request execution in the in-app preview. Default the exported server to
  loopback, document its configuration, and distinguish documentation serving from an
  API implementation. Do not execute generated projects during production generation.
- Add `scalar-reference` as a target in strict contracts, oRPC bindings/OpenAPI docs,
  job/cache/manifest readers, feature capabilities and output validation. Introduce a
  compatible reader before persisting the new artifact kind; retain old downloads.

If the intended output is a mock API, replace these target requirements with a dedicated
compatibility/security plan; do not relabel a reference viewer as a mock server.

## 7. UI/business separation

- Generator package: source detection/conversion, canonical snapshots, operation model,
  output adapters, compatibility, manifests, archives and static validation.
- App server services: ownership, snapshot persistence, revision selection, jobs,
  limits/quotas and target capabilities.
- Hooks: file reading, ingestion/workspace state, requests, cancellation, polling,
  target settings, downloads and stale-response protection.
- Pure utilities: target availability/view models, option normalization, naming,
  operation filtering and diagnostic formatting.
- Components: render props or consume hooks. No converters, raw-schema interpretation,
  manifest construction, storage writes or authorization logic in components.

Reuse `useHomeUpload` and split/reuse the project portion of `useArtifactWorkflow`.
Remove its project-document re-upload/inspection effect. Move the existing controls
into the workspace instead of cloning them. Preserve editor drafts, active page/tab,
scroll/focus and filters while generating, failing or cancelling another target.

## 8. Execution order and acceptance gates

| Step                        | Required work                                                                                                           | Gate                                                                                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Contracts/snapshot        | Versioned snapshot and readers, generation references, target capability model                                          | Old projects unchanged; invalid hashes rejected; snapshot records round-trip in local/R2 mocks                                                |
| 2 Ingestion reuse           | One ingestion program for home/demo/replacement; persist once; canonical-based output entry point                       | Spy/counter tests prove one Postman conversion per ingestion and zero converter calls when opening tools or generating project outputs        |
| 3 Unified workspace         | Home-only upload, Docs/SDK/Reference/Tools navigation, reuse target controls, session fallback                          | Real browser reaches every available output without re-upload or visiting a separate tool page                                                |
| 4 Existing target migration | OpenAPI/docs/SDK/Postman/MCP/sync use the selected snapshot; jobs/cache/history pinned to it                            | Equivalent contracts give equivalent output semantics; source/provenance identities remain correct; existing MCP backend/transport tests pass |
| 5 Scalar                    | Pin/probe adapter; source/archive output, preview, contracts, jobs and capability flag                                  | Trusted fresh project installs/builds/starts; browser renders operations without external contract/credential requests                        |
| 6 Entry-point cleanup       | Remove homepage split-link; redirect `/artifacts` to home; preserve old REST APIs/downloads; update guides/landing copy | Deep links handled; no lost projects/history; no stale “choose another uploader” instructions                                                 |
| 7 End-to-end/rollout        | Full regression gates, accessibility, cleanup, local then isolated R2 staging                                           | Existing and new gates pass; unavailable infrastructure remains explicitly unverified                                                         |

## 9. Required verification

- Table-driven JSON/YAML OpenAPI, Swagger and Postman inputs through the same home
  contract; malformed/unsupported inputs remain in place with actionable errors.
- Retain the synthetic repeated-request Postman regression; do not commit private
  uploads as fixtures. Test import, reopen, output generation and replacement.
- Count converter invocations across upload → owner read → target selection → job →
  download. Snapshot reuse must be proved beyond matching output hashes.
- Immutable canonical hashes across docs-only edits; source replacements create new
  snapshots; queued jobs keep their old snapshot; stale responses cannot switch views.
- Existing SDK language/client fixtures, docs overrides/whole-document edits/conflicts,
  independent ZIP hashes and both MCP schema/transport runtime combinations remain gates.
- Browser tests begin at home and navigate all views/actions, including Postman export,
  MCP selection/download and Scalar preview/download, with no second source upload.
- Test background ingestion recovery and session-to-project promotion separately from
  already-existing output-job recovery. Include storage failures and cancellation.
- Failed SDK/MCP/Scalar generation leaves docs, active editor drafts and other successful
  outputs usable. Failure in one optional target does not label the entire upload failed.
- Owner tokens protect canonical downloads, private tools/history and job operations.
  Public docs do not accidentally expose original uploads or private canonical snapshots.
- Scalar tests include generated project startup, no implicit proxy/plugin execution,
  malicious document descriptions, credential-free output and keyboard/mobile behavior.
- Import-graph tests enforce UI/server/generator boundaries. Run relevant Bun suites,
  all workspace typechecks, changed-file formatting, React Doctor for touched React,
  Next production build, generated-project tests and `agent-browser` verification.
- Stop every verification process and clean task directories. Keep live R2 acceptance
  and production rollout separate from local success.

## 10. Traceability and completion

This correction supersedes the original output-first UI in section 22, strengthens the
canonical-reuse requirement in sections 5/9/23, adds Scalar to sections 2/3/17/20/21/27,
and updates the milestones/definition of done in sections 29/31. Earlier converter/MCP,
security, reproducibility, ownership, jobs and testing requirements are retained.

Done means a user uploads a supported document once, receives docs/SDK/reference, and
can generate every supported target from that same workspace and pinned contract.
Moving a button or renaming Artifacts alone does not satisfy this correction.

## 11. Implementation and verification record

Implemented the home upload → canonical OpenAPI → project workspace flow. New
project generations store a content-addressed canonical snapshot, reused by owner
reads, selection, generation workers and output history. Existing generation records
remain readable. Docs prose and editable overrides stay separate from the contract.

The workspace exposes Docs, SDK, API Reference, and Tools & Exports. Downloads cover
current documentation, the existing SDK preview, OpenAPI JSON/YAML, Postman, MCP,
and Scalar. The SDK preview retains its existing TypeScript/fetch defaults. The
existing generator API's other client/language options remain unchanged. Tools use
hooks and pure utilities; switching views keeps the docs editor mounted.

Scalar 1.67.0 is pinned, locally bundled, statically typechecked, and served by a
loopback-only Bun project. Its in-app preview is sandboxed without network access.
The former separate artifacts entry redirects to the home upload.

Background ingestion has its own durable queue, immutable prepared result,
lease-fenced preparation, recoverable publication, capability authorization,
cancellation and retry. A browser refresh recovers progress. A synchronous storage
failure keeps the preview usable at home; it can be promoted after storage recovers
without another file upload.

Verification completed on 2026-09-03:

- Generator suite: **335 passed** across 52 files.
- App/server/contracts/UI/migration suite: **210 passed**, one live-R2 test skipped.
- Subsequent focused checks: **26 passed** for canonical/Scalar/architecture/project
  behavior; **11 passed** for jobs, mocked R2 ingestion and changed UI regressions;
  **6 passed** for artifact REST contracts, including Scalar ZIP delivery.
- All four workspace typechecks, changed-file formatting, dependency/license checks,
  and the Next production build passed.
- Fresh MCP installs/builds/tests, Node/Bun stdio and Docker stdio/HTTP startup passed
  for both backends. The isolated Scalar project starts and renders in a real browser.
- `agent-browser` passed home Postman upload, every workspace view, MCP filters and
  download, Postman export/sync, OpenAPI downloads, Scalar preview/download, mobile
  layout, keyboard activation, queued-job reload/cancel/retry/cache, editor preservation,
  large-upload reload recovery, storage-outage fallback and session promotion.
- React Doctor reports two pre-existing hydration findings in `ask-ai.tsx` and the
  reader's stored-sidebar initializer; no new React errors were introduced.

Live R2 staging and production rollout are not claimed complete: the required R2
configuration is absent. Mocked R2 tests cover conditional writes, pagination,
canonical snapshots, output jobs and ingestion; they do not replace that live gate.
