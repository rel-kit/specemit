# Artifact workflow implementation ledger

Source contracts: the root `spec-emit-openapi-postman-mcp-implementation-plan.md`
and the repository-aligned implementation plan approved in this task. This ledger
records implemented scope separately from local verification and external rollout.

## Repository decisions

- Generation, conversion, canonicalization, schema emission, manifests and archives
  belong to `packages/sdk-generator`. Routes, storage integration and ownership
  belong to `apps/docs/server`; workflow state belongs to hooks and pure utilities.
  Components consume prepared values/callbacks and reuse `@specemit/ui`.
- Existing packages replace the proposal's additional workspaces. Browser consumers
  use `@specemit/sdk-generator/artifacts`; fixed worker programs use separate Node
  exports. Import-graph tests enforce these boundaries.
- Effect 4 `Context.Service`, named `Effect.fn`, scoped resources and tagged errors
  replace the proposal's older Effect examples. Generation runs in terminable Bun
  processes with fixed configuration and sanitized environments.
- Canonical OpenAPI 3.1 controls execution. Existing documentation identity,
  materialization, overrides, edit tokens, revision conflict resolution and the
  read-only API Reference remain in use. The later unified-workspace direction adds
  an isolated Scalar reference viewer; no CMS, Liveblocks integration, new database
  or account system is introduced.
- Local/R2 content-addressed objects and versioned JSON records replace database
  tables. Existing project readers/retention remain compatible; reads do not migrate
  records. Collection synchronization is upload, review and download.
- Valibot artifacts contain no direct Zod dependency/import. MCP SDK v2 retains its
  own transitive Zod dependency. Production only statically verifies artifacts;
  trusted repository fixtures are the only generated projects executed by tests.
- Exact dependency pins and official Collection schemas are checked by
  `scripts/verify-artifact-dependencies.ts`. Fixture provenance includes source,
  options, generator versions and hashes. Scheduled isolated dependency-upgrade
  probes replace automatic dependency-update merges.

## Requirement traceability

Paths below are relative to this package unless prefixed with `apps/`, `tests/`,
`scripts/` or `.github/`. `AW` means `src/generator/artifact-workflows`.

| Original section            | Implementation and repository adaptation                                                                                       | Acceptance evidence                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| 1 Executive summary         | Full conversion/MCP/project artifact workflow, retaining SDK/docs                                                              | Generator, API and browser suites                                                      |
| 2 Confirmed decisions       | Existing package ownership; Bun/Effect 4; official MCP v2                                                                      | Dependency pins, architecture tests, strict typecheck                                  |
| 3 Product/engineering goals | `/artifacts`, owner Artifacts sheet, diagnostics, downloads, jobs                                                              | Real browser upload/conversion/selection/history flows                                 |
| 4 Non-goals                 | No CMS/accounts/database/remote Postman writes; no OAuth browser/refresh, mTLS or signed auth                                  | Documented runtime boundary and generated README                                       |
| 5 Architecture principles   | `AW/types`, `specification`, `program`, immutable artifacts, explicit diagnostics                                              | Canonical/worker tests; import graph                                                   |
| 6 Turborepo structure       | Existing SDK/app/UI/template packages; separate browser and Node exports                                                       | Workspace and architecture regression suites                                           |
| 7 Domain model              | Input/source/provenance/diagnostic/manifest contracts and original identities                                                  | `AW/__tests__/specification.spec.ts`, process tests                                    |
| 8 Effect services           | Specification/Postman services, generation programs and fixed worker finalizers                                                | Compatibility, process interruption and SDK service tests                              |
| 9 Canonical pipeline        | Explicit semantic 3.1 upgrade; reference policy; shared operation index; SDK projection                                        | JSON/YAML, Swagger, nullability/bounds, recursion, inherited values, ID tests          |
| 10 OpenAPI → Postman        | `AW/postman`, official v2.1 validation, curated options, reproducible examples                                                 | Postman schema/golden/round-trip tests                                                 |
| 11 Postman → OpenAPI        | `AW/postman-input`, request origins, inference, merging/examples, redaction and loss reports                                   | Nested/auth/variables/scripts/files/disabled fields fixtures                           |
| 12 MCP architecture         | `AW/mcp`, shared operation selection/request wrappers, static verification                                                     | Both backends' compiled and executable fixture projects                                |
| 13 MCP operation model      | Grouped parameter locations, full root schemas, response envelopes and annotations                                             | Schema, request serialization, protocol/input/output tests                             |
| 14 Orval integration        | Pinned programmatic MCP/single output; fixed adapter; retained models/client/handlers                                          | Published-output compatibility fixture, AST adapter and golden files                   |
| 15 Zod backend              | Direct root validators plus retained applicable Orval schemas                                                                  | Strict compile, valid/invalid inputs, stdio/HTTP calls                                 |
| 16 Valibot backend          | Direct emitter and Standard Schema/JSON Schema adapter; no string-converted Zod                                                | Equivalent backend inputs/tool sets, recursion/compositions, dependency checks         |
| 17 Generated project        | Shared server factory; transport entrypoints; exact packages/tsconfig/tests/env/README; optional source/Docker                 | Fresh isolated install, Node/Bun startup, Docker build/start, independent ZIP reader   |
| 18 Authentication           | Per-operation AND/OR/anonymous security; deterministic env names; protected arguments; redirect refusal                        | `authentication.json` and both backends' mocked upstream tests                         |
| 19 Filtering                | Intersecting includes, exclusion precedence, deprecated/internal defaults, explicit read-only, 50/100/500 thresholds           | Pure selection/schema suite; real browser options/tool count                           |
| 20 API routes               | Thin Node REST, oRPC procedures and exported OpenAPI; safe request IDs/statuses/diagnostics                                    | `tests/integration/artifact-api.test.ts`, contract suite                               |
| 21 Documentation            | Existing materializer/identities and explicit SDK-unavailable fallback; two new guides; generated README                       | SDK/docs regression, saved-project merge/override tests, content suite                 |
| 22 UI                       | Hook-driven standalone/owner workflows; pure view models; clean shared-UI components                                           | Import graph, UI utility tests and agent-browser flows                                 |
| 23 Storage/cache            | Deterministic ZIP/hash manifests; source/template/dependency/options/project-revision identity; private JSON history/cache     | Process equality, independent ZIP validation, project/cache/CAS tests                  |
| 24 Security                 | Received-byte/depth/ref/file limits; external refs/config/path rejection; credential redaction; ownership; inert scripts/files | Hostile schema/worker/API/storage fixtures and HTTP request checks                     |
| 25 Performance              | Parse-once canonical handoff; bounded child processes/concurrency; sync/background thresholds; deadlines                       | Worker cancellation, 10/100/500 and heavy/recursive/nested benchmarks                  |
| 26 Observability            | Named Effect spans, phase/resource/count metrics, bounded labels, operator dashboard                                           | Metrics/quota CAS tests and authenticated dashboard browser check                      |
| 27 Testing                  | Minimal named fixtures, reviewed goldens, existing Petstore/OpenAI/Microsoft/Cloud/KSA suites                                  | Explicit first-party Bun suites, fresh projects, browser, dependency/provenance checks |
| 28 Turbo/CI                 | Artifact/generated/browser commands; typecheck/build/format gates; scheduled benchmarks/upgrade probes                         | Local command results below; GitHub execution remains a deployment gate                |
| 29 Milestones               | Original milestones 0–6 map to phases below; uploaded collection sync included                                                 | Per-phase gates below                                                                  |
| 30 Risks                    | Pinned adapters, blocking unsupported inputs, explicit degraded outputs, bounded execution and capability storage              | Compatibility/security/race tests and operator runbook                                 |
| 31 Definition of done       | Local implementation verified separately from staging/production acceptance                                                    | Do not treat missing R2 credentials or unexecuted CI as passed                         |
| 32 Delivery order           | Compatibility → canonical → Postman → Zod → Valibot/HTTP → jobs/cache/history → sync                                           | Version-compatible storage, independent output/job rollout flags                       |

## Phase coverage and acceptance gates

| Phase                       | Delivered behavior                                                                                                                                                                                 | Gate status                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 0 Compatibility             | Exact approved pins; Scalar semantic upgrade; Orval output adaptation; MCP schema APIs; reviewed fixtures                                                                                          | Local compatibility/compile/fresh-install gates passed                              |
| 1 Canonical/shared model    | Content detection/validation, immutable raw source and hashes, internal refs/recursive schemas, shared operation identities/inheritance; isolated upload preview and explicit fallback diagnostics | Canonical, SDK/docs/legacy and saved-edit regression gates passed                   |
| 2 Postman                   | Schema-validated export/import; provenance, inference/loss reports, disabled-field handling, saved examples, credential placeholders; identical JSON/YAML contract                                 | Fixture schema validation, semantic round trips and browser conversion gates passed |
| 3 Zod MCP                   | Selection, Orval adapter, all argument groups, strict schemas, per-operation auth/servers, bounded inline files, HTTP response handling and packaged source                                        | Compilation, mocked HTTP, protocol, stdio and fresh-install gates passed            |
| 4 Valibot/HTTP              | Direct Valibot emitter; same tools/requests; official stateless HTTP/Hono, separate incoming auth, host/origin/body controls, shutdown and optional Docker                                         | Backend/transport protocol and Docker gates passed                                  |
| 5 Artifacts/jobs            | Reproducible project-aware manifests/ZIPs; immutable revisions; local/R2 CAS storage; private history/cache; leases/retries/cancel/delete fencing, quotas, cleanup                                 | Local and mocked R2 passed; **live R2 staging gate remains unverified**             |
| 6 Collection sync           | Uploaded collection + canonical revision; retained inert custom content; explicit removal; diff review and download acknowledgement                                                                | Stable sync/custom-content/deletion fixtures and browser review passed              |
| Cross-cutting UI/operations | Hooks/utilities separation; docs-only fallback; upload/owner workflows; real job polling/recovery; operator dashboard; guides/CI                                                                   | Local build/browser/React Doctor evidence below; external rollout remains pending   |

## Verification commands and results

Planning baseline was 31 tests across seven files plus generator typechecking. It
is not counted as new-feature acceptance. Final implementation verification uses:

```sh
bun run typecheck
bun test ./packages/sdk-generator
bun test ./apps/docs/server/api ./tests/integration ./tests/contracts ./tests/ui ./tests/migration ./tests/e2e
bun run check:artifact-dependencies
bun run test:generated
bun run --cwd apps/docs build
bun run test:browser
bun run benchmark:artifacts
bun run check:format-changed
```

The fresh-project command independently reads ZIPs with Python's standard library,
checks CRCs/file hashes, installs without workspace symlinks, builds/tests, starts
both backends under Node and Bun, and builds/starts their Docker images. Protocol
fixtures call trusted mocked HTTP over stdio and Streamable HTTP; invalid arguments
must fail before upstream execution. Production requests never perform these installs
or execute the generated application.

Process tests cover deadlines, already-aborted requests, interruption during active
TypeScript verification, canonical-preview cleanup, fresh-process equality, and
synchronous/background project artifact equality. Job tests cover competing real
process locks, R2 ETags/pagination, crash recovery, expired/stale owners, infrastructure
retry, cancellation, deletion, pinned revisions, changed-generator refusal and cache
hits. Existing docs tests cover whole-document edits/replacements/conflicts and legacy
records. Browser verification covers uploads, filters, backend/transport choices,
conversion formats, actual downloads, sync acknowledgement, mobile width, keyboard/error
focus, job reload recovery/cancellation/retry/cache and the operator dashboard.

Local results on 2026-09-03 (Bun 1.3.10, macOS arm64):

| Gate                                              | Result                                                                                                                                                                              |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace typechecking                            | All four workspaces passed                                                                                                                                                          |
| Full generator regression                         | 331 passed, 0 failed across 51 files                                                                                                                                                |
| Final worker/finalizer suite                      | 5 passed, including an additional phase-interruption test after the full run                                                                                                        |
| App/server/contracts/integration/UI/migration/e2e | 207 passed, 0 failed; one live R2 test explicitly skipped                                                                                                                           |
| Frozen install                                    | Lockfile accepted; no dependency changes                                                                                                                                            |
| Dependency/license/provenance                     | Passed                                                                                                                                                                              |
| Fresh generated projects                          | Zod and Valibot: independent ZIP/hash validation, isolated install/build/test, Node/Bun stdio, Docker stdio/HTTP startup passed                                                     |
| Next production build                             | Passed                                                                                                                                                                              |
| Browser                                           | Uploads, both conversion downloads, MCP download, sync review, errors/mobile/keyboard, history/jobs/cache, editor-draft preservation and operator flows passed without intervention |
| Benchmark corpus                                  | All ten cases passed; see ARTIFACT-BENCHMARKS.json                                                                                                                                  |
| Changed-file formatting / diff whitespace         | Passed                                                                                                                                                                              |
| React Doctor                                      | Changed tracked files: 0 errors, 2 warnings. Full app scan: 2 pre-existing errors, 146 warnings; details below                                                                      |
| Explicit live R2 retry                            | Failed before connecting: storage profile unavailable in root/docs processes                                                                                                        |

The full React Doctor scan includes untracked new components. Its two errors are
existing browser-global hydration branches in unchanged ask-ai.tsx and
generated-docs-experience.tsx. New workflow warnings about asynchronous effect
updates are guarded by AbortController and request ownership; operator loading
cleanup is guarded in finally. Remaining new warnings concern render complexity,
intentional sequential CAS/chunk operations, module-scoped process identity and
Zod spelling. No rules were suppressed and unrelated reader/chat code was not
rewritten. The full scan is not reported as a clean pass.

The benchmark corpus is generated by scripts/benchmark-artifacts.ts with explicit
source hashes, options, dependency pins and generator fingerprint. On this machine,
500 tools took about 5.4 seconds for Zod and 7.1 seconds for Valibot, including static
verification. Sampled process-tree peak memory reached about 1.2 GiB. These are local
measurements on a shared machine, not deployment capacity guarantees.

## Limits and remaining external gates

- Production flags `ARTIFACT_POSTMAN_ENABLED`, `ARTIFACT_MCP_ENABLED` and
  `ARTIFACT_JOBS_ENABLED` default off. Rollback stops new submissions while keeping
  documentation reads, stored records and owner downloads available. No production
  deployment was performed in this task.
- Live R2 acceptance requires an isolated staging bucket and configured repository
  `R2_*` variables. `R2_STAGING_SMOKE=1` fails when its profile is missing. The default
  suite explicitly skips this one external test; mocks are not evidence of live R2
  correctness. Multi-worker interruption/lease/cleanup checks must also be exercised
  against staging before production jobs are enabled.
- GitHub CI and scheduled dependency-upgrade probes are authored but have not run on
  GitHub in this local task. Local checks do not prove hosted runner or deployment
  configuration.
- History retains all artifacts for live projects under the existing retention policy.
  Deleted-project cleanup waits seven days and respects active leases. History pages
  scan project metadata; add a time index if histories grow beyond thousands of jobs.
- Benchmark reports distinguish worker CPU/kernel peak RSS from sampled process-tree
  peak RSS, which includes compiler children. Compiler CPU is not included in worker
  CPU totals; sampled memory may miss peaks between 50 ms samples.
- Unsupported input semantics block the affected MCP artifact. Unsupported output
  constraints are explicitly diagnosed. OAuth browser/refresh flows, mTLS, request
  signing, user plugins/templates, source URL fetching and local file inputs remain
  the approved non-goals.

Operator setup, cleanup, quotas, remote HTTP authentication, retention and staged rollout
are documented in `apps/docs/content/docs/artifact-operations.mdx`; user workflows are
in `apps/docs/content/docs/artifact-workflows.mdx`.

## Follow-up: Postman requests without saved responses

A valid collection with repeated method/path requests and empty saved-response arrays
exposed Scalar merge output containing an empty OpenAPI Responses Object. The adapter
now supplies the existing undocumented default response for both absent and empty
response maps, without inventing a status code or response schema. Upload failures
also retain the safe converter message and pointer instead of an OpenAPI-only error.

The synthetic postman-repeated-request-no-responses.json fixture protects this case;
no user collection values are stored in fixtures. Verification: 49 targeted converter,
canonicalization and API tests passed, all workspace typechecks and the production
build passed, and real browser uploads through both homepage documentation and the
artifact conversion/download flow passed with the supplied collection. Its original
bytes were unchanged; five Postman requests became four distinct API operations.

## Unified upload and workspace correction

The standalone artifact upload entry now redirects home. New projects retain their
canonical snapshot and reuse it for owner reference reads and output jobs. Docs,
SDK, API Reference and Tools & Exports share one workspace, with editor state retained
across tab changes. Scalar 1.67.0 exports a bundled, read-only Bun viewer and sandboxed
preview. Large initial uploads use the dedicated ingestion queue; storage failures
preserve the in-memory workspace, which can be promoted without uploading again.

See [the unified workspace implementation record](../../spec-emit-unified-upload-workspace-plan.md)
for current acceptance evidence. Live R2 staging remains unverified.
