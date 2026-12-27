- 2026-08-01: Coordinator selected the only active change
  `specemit-rebrand-demos-openapi-reference`, created branch
  `fix/specemit-rebrand-demos-openapi-reference`, added iterator note files, and
  prepared Phase 1 dispatch for tasks 1.1-1.8.
- 2026-08-01: Phase 1 worker captured starting status and source revision in
  `plans/evidence/specemit-rebrand-demos-openapi-reference/phase-1-baseline.md`.
  Starting `git status --short` contained only the three iterator note files;
  the prompt-named `GeneratedApiClient.ts` and `ide-example.tsx` deletions were
  not present.
- 2026-08-01: Baselines run before edits: `bun test tests/contracts`,
  targeted upload/API tests, targeted persistence tests, `bun test tests/ui`,
  targeted migration/workspace tests, public compatibility, parity, and
  `bun run check`. All passed; no pre-existing failures recorded.
- 2026-08-01: Added failing regression coverage in
  `tests/migration/specemit-identity.test.ts`,
  `tests/contracts/demo-openapi-reference-contract.test.ts`,
  `tests/integration/demo-openapi-api.test.ts`,
  `tests/integration/upload-docs-persistence.test.ts`,
  `tests/ui/demo-openapi-reference-ui.test.ts`, and
  `tests/e2e/demo-openapi-workflow.test.ts`.
- 2026-08-01: Phase 1 verification commands after adding coverage:
  `bun test tests/migration/specemit-identity.test.ts` fails on the missing
  workspace rename, unresolved `@specemit/api`, old active names, and old
  persisted/temp/banner identifiers.
- 2026-08-01: `bun test
  tests/contracts/demo-openapi-reference-contract.test.ts` fails on missing demo
  schema exports/route metadata and missing `openApiReference` in upload/reopen
  success schemas.
- 2026-08-01: `bun test tests/integration/demo-openapi-api.test.ts` fails on
  missing demo oRPC/API behavior returning a Not Found body for demo procedures.
- 2026-08-01: `bun test tests/integration/upload-docs-persistence.test.ts`
  keeps the existing persistence cases passing and fails on missing
  `openApiReference`, source reconstruction from the separate source file, and
  duplicate source content inside the docs payload.
- 2026-08-01: `bun test tests/ui/demo-openapi-reference-ui.test.ts` fails on the
  missing `/demos` route, missing generated-workspace reference tab, and old
  striped/SWTOSDK landing source.
- 2026-08-01: `bun test tests/e2e/demo-openapi-workflow.test.ts` fails first on
  `GET /docs/demos` returning 404 instead of 200 through
  `createApiApp().handle()`; the test uses the real docs contract client and
  isolated local persistence cleanup for the remaining workflow assertions.
- 2026-08-01: Cleanup check `bun run check:ports` reports port 1111 free and
  port 3001 occupied by pre-existing `node` PID 97817. This worker did not start
  services or bind ports.
- 2026-08-01: Next step is Phase 2, tasks 2.1-2.7, the clean Specemit rename.
- 2026-08-01: Phase 2 worker completed tasks 2.1-2.7. Renamed active
  first-party workspaces, dependencies, imports, Shadcn aliases, package
  filters, runtime identity constants, product copy, README/package docs,
  OpenAPI title, remembered-doc cookie, local persistence directory, and
  first-party temp prefixes to Specemit. Added private app package entry points
  for `@specemit/api` and `@specemit/docs` so Bun package resolution can verify
  renamed workspace names without old aliases.
- 2026-08-01: Ran `bun install` and removed stale generated
  `node_modules/@swtosdk` symlinks left by the previous install so
  `import.meta.resolve('@swtosdk/contracts')` fails as required. No service was
  started.
- 2026-08-01: Phase 2 checks passed: `bun run konsistent:validate`,
  `bun run konsistent`, targeted migration suite, `tests/ui/shared-ui-exports`,
  public compatibility, remembered-cookie state, docs-content, landing/source UI
  tests, `@specemit/ui check`, `@specemit/sdk-generator-templates check`,
  `@specemit/api check`, `@specemit/docs check`, `@specemit/contracts
  typecheck`, targeted existing contracts, contract OpenAPI title check,
  parity suite after baseline update, `@specemit/sdk-generator check`, active
  old-name scan, and `git diff --check`.
- 2026-08-01: Recorded Phase 2 evidence in
  `plans/evidence/specemit-rebrand-demos-openapi-reference/phase-2-rename.md`.
  Parity audit regenerated every positive fixture and found 144 changed
  artifact/file digest entries, all explained by replacing only
  `@swtosdk/sdk-generator` with `@specemit/sdk-generator`; rejected differences:
  0. Updated `packages/sdk-generator/test/parity/baseline.json` only with
  `UPDATE_SDK_PARITY_BASELINE=1 bun test
  packages/sdk-generator/test/parity/parity.spec.ts`.
- 2026-08-01: Expected later-phase failures remain: full
  `@specemit/contracts check` reaches the Phase 3/5 failing demo/reference
  contract tests, and full upload persistence still fails on the Phase 5
  `openApiReference` reconstruction assertions. These are not Phase 2 blockers.
- 2026-08-01: Next step is Phase 3, tasks 3.1-3.6, curated demo contracts and
  API.
- 2026-08-01: Phase 3 worker completed tasks 3.1-3.6. Added
  `docs.demos.list` and `docs.demos.process` contract schemas/routes/OpenAPI
  metadata, optional response-schema preservation for `openApiReference`,
  stable public demo catalog projection, local fixture resolution below
  `packages/sdk-generator/fixtures`, typed `demo_not_found` and
  `demo_unavailable` failures, oRPC handlers, and direct `GET /docs/demos` /
  `POST /docs/demos/process` Elysia routes.
- 2026-08-01: Phase 3 files changed by this worker:
  `packages/contracts/src/schemas.ts`, `packages/contracts/src/router.ts`,
  `packages/contracts/src/openapi.ts`, `packages/contracts/src/index.ts`,
  `apps/api/src/openapi-demos.ts`, `apps/api/src/contracts.ts`,
  `apps/api/src/index.ts`, `tests/contracts/contract-router.test.ts`,
  `tests/contracts/upload-docs-contract.test.ts`, and this change's
  `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`.
- 2026-08-01: Phase 3 checks passed: `bun run --filter @specemit/contracts
  typecheck`, `bun run --filter @specemit/api typecheck`, `bun test
  tests/contracts/demo-openapi-reference-contract.test.ts
  tests/contracts/contract-router.test.ts tests/contracts/upload-docs-contract.test.ts
  tests/contracts/api-contract-binding.test.ts`, `bun test
  tests/integration/demo-openapi-api.test.ts`, `bun run --filter
  @specemit/contracts check`, `bun run --filter @specemit/api check`, direct
  `createApiApp().handle(GET /docs/demos)` smoke returning
  `swagger-petstore,atlas-projects`, and `git diff --check`.
- 2026-08-01: `bun test tests/e2e/demo-openapi-workflow.test.ts` now passes the
  former Phase 3 failure at direct `GET /docs/demos` and demo processing, then
  fails on the Phase 5-owned saved-document reopen `openApiReference`
  reconstruction assertion. This is not a Phase 3 blocker.
- 2026-08-01: Next step is Phase 4, tasks 4.1-4.5, curated demo page.
- 2026-08-01: Phase 4 worker completed tasks 4.1-4.5. Added the docs demo
  list/process client surface, a narrow `activateGeneratedDocsSession` helper
  shared by upload and demo success, checked-in SVG marks for the two approved
  demos, and the `/demos` route with API-backed catalog loading, retry, empty,
  processing, failure, safe source links, remembered-cookie persistence, and
  saved-doc navigation.
- 2026-08-01: Phase 4 files changed by this worker:
  `apps/docs/app/demos/page.tsx`,
  `apps/docs/public/demos/swagger-petstore.svg`,
  `apps/docs/public/demos/atlas-projects.svg`,
  `apps/docs/app/upload-demo/orpc-client.ts`,
  `apps/docs/app/upload-demo/upload-session.ts`,
  `apps/docs/app/page.tsx`, and this change's `tasks.md`, `PROGRESS.md`, and
  `DECISIONS.md`.
- 2026-08-01: Phase 4 checks passed: `bun test
  tests/ui/demo-openapi-reference-ui.test.ts --test-name-pattern "/demos
  renders"`, `bun run --filter @specemit/docs typecheck`, `bun run --filter
  @specemit/docs check`, `git diff --check`, and `bun run check:ports`.
- 2026-08-01: Phase 4 `agent-browser` verification used session
  `specemit-phase4` with API port 1111 and docs port 3001 plus isolated local
  storage at `/tmp/specemit-phase4-docs-storage`. Desktop `1440x1000` and
  mobile `390x844` `/demos` both rendered the two API catalog cards with loaded
  local SVG marks, no page errors, no console errors, and no horizontal
  overflow. Processing `swagger-petstore` navigated to a saved generated-docs
  URL and wrote `specemit_remembered_docs`. Browser session closed, services
  stopped, verification storage removed, and ports 1111/3001 were free.
- 2026-08-01: Expected later-phase failures remain: full `bun test
  tests/ui/demo-openapi-reference-ui.test.ts` now passes the `/demos` test and
  still fails on Phase 6 API Reference tab assertions and Phase 7 hero
  assertions; `bun test tests/e2e/demo-openapi-workflow.test.ts` still fails on
  the Phase 5 saved-document reopen `openApiReference` reconstruction
  assertion.
- 2026-08-01: Next step is Phase 5, tasks 5.1-5.6, shared OpenAPI reference
  contract and persistence.
- 2026-08-01: Phase 5 worker completed tasks 5.1-5.6. Rechecked the exact
  Fumadocs resolver set in a disposable `/tmp` package: `fumadocs-openapi`
  11.2.2, `fumadocs-ui` 16.14.0, direct `fumadocs-core` 16.14.0,
  `@scalar/api-client-react` 2.0.37, `json-schema-typed` 8.0.2, React/React DOM
  19.2.6, Next 16.2.6, Zod 4.2.1, and `@types/react` 19.2.7 resolved under
  Bun. `npm view` confirmed peer ranges: `fumadocs-openapi` accepts
  `fumadocs-core`/`fumadocs-ui` `^16.10.0`,
  `@scalar/api-client-react` `^2.0.20`, `json-schema-typed` `*`, React/DOM
  `^19.2.0`; `fumadocs-ui` 16.14.0 peers exactly on `fumadocs-core` 16.14.0;
  `fumadocs-core` 16.14.0 peers on Next 16.x, React/DOM `^19.2.0`, and Zod
  4.x.
- 2026-08-01: Phase 5 files changed by this worker:
  `apps/api/src/openapi-reference.ts`, `apps/api/src/upload-docs.ts`,
  `apps/api/src/openapi-demos.ts`, `apps/api/src/docs-persistence.ts`,
  `apps/api/src/docs-persistence-local.ts`,
  `apps/api/src/docs-persistence-supabase.ts`,
  `packages/contracts/src/schemas.ts`,
  `tests/contracts/upload-docs-contract.test.ts`,
  `tests/integration/upload-docs-persistence.test.ts`,
  `tests/integration/upload-docs-preview.test.ts`,
  `tests/ui/upload-docs-preview.test.ts`,
  `tests/ui/upload-docs-tree-view.test.ts`,
  `tests/ui/upload-docs-upload-state.test.ts`, and this change's
  `tasks.md`, `PROGRESS.md`, and `DECISIONS.md`.
- 2026-08-01: Phase 5 implementation extracted the shared accepted OpenAPI
  parser/reference payload builder, made upload and demo success return the
  accepted parsed document as `openApiReference.bundled`, made upload/reopen
  success schemas require the shared reference payload while failures still
  strip it, and changed local/Supabase reopen flows to read stored source only
  after private-reference authorization. Local docs records no longer persist
  `sourceContent`; it remains only in the separate source file.
- 2026-08-01: Phase 5 checks passed: `bun test
  tests/contracts/demo-openapi-reference-contract.test.ts
  tests/contracts/upload-docs-contract.test.ts`; `bun test
  apps/api/src/docs-persistence.test.ts
  tests/integration/upload-docs-persistence.test.ts`; `bun test
  tests/e2e/demo-openapi-workflow.test.ts`; `bun test
  tests/integration/demo-openapi-api.test.ts
  tests/integration/upload-docs-preview.test.ts`; `bun test
  tests/ui/upload-docs-preview.test.ts tests/ui/upload-docs-upload-state.test.ts
  tests/ui/upload-docs-tree-view.test.ts`; `bun test tests/contracts
  tests/integration/upload-docs-api.test.ts
  tests/integration/upload-docs-validation.test.ts
  tests/integration/upload-docs-preview.test.ts
  tests/integration/upload-docs-persistence.test.ts
  tests/integration/demo-openapi-api.test.ts
  tests/e2e/demo-openapi-workflow.test.ts`; `bun run --filter @specemit/api
  typecheck`; `bun run --filter @specemit/contracts typecheck`; `bun run
  --filter @specemit/api check`; `bun run --filter @specemit/contracts check`;
  `bun run --filter @specemit/docs typecheck`; `bun run --filter @specemit/docs
  check`; `git diff --check`; and `bun run check:ports`.
- 2026-08-01: `bun run check:ports` reported ports 1111 and 3001 free. No
  services were started by this worker. `next build` temporarily rewrote
  `apps/docs/next-env.d.ts`; the generated churn was restored before handoff.
- 2026-08-01: Expected later-phase failures remain: full `bun test
  tests/ui/demo-openapi-reference-ui.test.ts` still has Phase 6 API Reference
  tab assertions and Phase 7 hero assertions pending. Next step is Phase 6,
  tasks 6.1-6.6, read-only API Reference UI.
- 2026-08-01: Phase 6 worker completed tasks 6.1-6.6. Pinned
  `fumadocs-openapi` 11.2.2, `fumadocs-ui` 16.14.0, `fumadocs-core` 16.14.0,
  `@scalar/api-client-react` 2.0.37, and `json-schema-typed` 8.0.2 through Bun
  in `apps/docs/package.json`/`bun.lock`; imported
  `fumadocs-openapi/css/preset.css` and added Fumadocs OpenAPI/API Docs Tailwind
  sources in `apps/docs/app/globals.css`.
- 2026-08-01: Phase 6 files changed by this worker:
  `apps/docs/package.json`, `bun.lock`, `apps/docs/app/globals.css`,
  `apps/docs/app/upload-demo/upload-session.ts`,
  `apps/docs/app/upload-demo/generated-docs-experience.tsx`,
  `tests/ui/demo-openapi-reference-ui.test.ts`,
  `tests/ui/upload-docs-preview.test.ts`, and this change's `tasks.md`,
  `PROGRESS.md`, and `DECISIONS.md`.
- 2026-08-01: Phase 6 implementation stores `openApiReference` in the generated
  session, adds the **API Reference** generated-workspace tab, resets new
  sessions to Docs through the existing `session.id` effect, renders the bundled
  payload with `createOpenAPIPage`, uses `storageKeyPrefix:
  'specemit-openapi-reference-'`, sets `playground.enabled: false`, omits the
  playground slot from the Fumadocs operation layout, and contains missing or
  failed reference rendering inside the reference pane.
- 2026-08-01: Phase 6 checks passed: `bun test
  tests/ui/demo-openapi-reference-ui.test.ts --test-name-pattern "generated
  workspace exposes"`; `bun test tests/ui/upload-docs-preview.test.ts
  tests/ui/upload-docs-tree-view.test.ts tests/ui/upload-docs-upload-state.test.ts
  tests/ui/upload-docs-sdk-download.test.ts`; `bun run --filter @specemit/docs
  typecheck`; `bun run --filter @specemit/docs build`; `bun run --filter
  @specemit/docs check`; `git diff --check`; and `bun run check:ports`.
- 2026-08-01: Phase 6 `agent-browser` verification used session
  `specemit-phase6` with API port 1111 and docs port 3001 plus isolated local
  storage at `/tmp/specemit-phase6-docs-storage`. Desktop generated Petstore
  docs from `/demos`, opened the saved generated-docs URL, selected API
  Reference, and confirmed Docs/Code tabs plus the download action still
  existed, no send/try buttons or credential inputs rendered, no page errors
  occurred, no `/api/v3` operation-server requests were captured, and no
  horizontal overflow existed. Mobile `390x844` reopened the same saved docs,
  confirmed reset to Docs, selected API Reference, and confirmed the same
  read-only/no-overflow checks. Browser session closed, services stopped,
  verification storage removed, and ports 1111/3001 were free.
- 2026-08-01: `next build` rewrote `apps/docs/next-env.d.ts` from dev route
  types to build route types during `build`/`check`; this generated churn was
  restored before handoff. Expected later-phase failure remains: full `bun test
  tests/ui/demo-openapi-reference-ui.test.ts` still includes the Phase 7 landing
  hero assertion. Next step is Phase 7, tasks 7.1-7.3, landing and active
  documentation.
- 2026-08-01: Phase 7 worker completed tasks 7.1-7.3. Replaced only the
  landing hero `StripedPattern` call with one static `aria-hidden`
  `pointer-events-none` radial-gradient layer, removed the now-unused landing
  import, and left the shared `StripedPattern` component/export in place.
- 2026-08-01: Phase 7 files changed by this worker:
  `apps/docs/app/upload-demo/production-landing.tsx`,
  `apps/docs/app/docs/[slug]/page.tsx`,
  `apps/docs/content/docs/sdk-generator.mdx`,
  `apps/docs/content/docs/api-service.mdx`,
  `apps/docs/content/docs/verification.mdx`, `README.md`,
  `tests/ui/demo-openapi-reference-ui.test.ts`, and this change's `tasks.md`,
  `PROGRESS.md`, `DECISIONS.md`, and `BLOCKERS.md`.
- 2026-08-01: Phase 7 implementation updated active navigation and current docs
  to link `/demos`, describe upload versus demo entry points, name Docs, Code,
  and read-only API Reference views, and disclose the clean saved-reference
  break for old browser references.
- 2026-08-01: Phase 7 checks passed: `bun test
  tests/ui/demo-openapi-reference-ui.test.ts tests/ui/upload-docs-landing.test.ts
  tests/ui/upload-docs-accessibility.test.ts tests/integration/docs-content.test.ts
  tests/migration/specemit-identity.test.ts`; `bun test tests/ui`; `bun run
  --filter @specemit/docs typecheck`; `bun run --filter @specemit/docs check`;
  `git diff --check`; and `bun run check:ports`.
- 2026-08-01: Phase 7 `agent-browser` verification used session
  `specemit-phase7` with API port 1111 and docs port 3001 plus isolated local
  storage at `/tmp/specemit-phase7-docs-storage`. Desktop `1440x1000` landing
  rendered Specemit navigation with Upload and Demos links, computed the
  radial-gradient hero layer, had zero horizontal overflow, no page errors, and
  only normal Next/React dev console logs. `/demos` loaded both approved demo
  cards through the API. Mobile `390x844` landing kept the nav/content readable,
  had zero horizontal overflow, computed the same radial-gradient layer, and the
  first keyboard focus target was visible. Browser session closed, services
  stopped, verification storage removed, `apps/docs/next-env.d.ts` generated
  churn restored, and ports 1111/3001 were free.
- 2026-08-01: Next step is Phase 8, tasks 8.1-8.8, full verification and
  evidence. Phase 8 full evidence was intentionally not run by this worker.
- 2026-08-01: Phase 8 worker completed tasks 8.1-8.8. Full verification
  evidence is recorded in
  `plans/evidence/specemit-rebrand-demos-openapi-reference/phase-8-full-verification.md`
  with desktop and mobile screenshots, snapshots, console, page-error, network,
  and observation captures.
- 2026-08-01: Phase 8 command checks passed: `bun test tests/migration
  tests/contracts tests/integration tests/ui tests/e2e`; `bun test
  packages/sdk-generator/test/public/public-compatibility.spec.ts`; `bun test
  packages/sdk-generator/test/parity/parity.spec.ts`; `bun run --filter
  @specemit/contracts check`; `bun run --filter @specemit/sdk-generator check`;
  `bun run --filter @specemit/ui check`; `bun run --filter @specemit/api
  check`; `bun run --filter @specemit/docs check`; `bun run check`; `bun test
  tests/e2e/demo-openapi-workflow.test.ts
  tests/integration/demo-openapi-api.test.ts
  tests/integration/upload-docs-validation.test.ts
  tests/integration/upload-docs-preview.test.ts
  tests/integration/upload-docs-persistence.test.ts`; `git diff --check`; and
  `bun run check:ports`.
- 2026-08-01: Phase 8 `agent-browser` verification used session
  `specemit-phase8` with only API port 1111 and docs port 3001 plus isolated
  storage at `/tmp/specemit-phase8-docs-storage`. Desktop `1440x1000` and
  mobile `390x844` verified upload, demo, generated docs, API Reference,
  readable/accessible snapshots, no horizontal overflow, no page errors, no
  non-localhost or operation-server network requests, and no read-only
  request-execution controls. Browser closed, services stopped, isolated
  storage removed, and ports 1111/3001 were free.
- 2026-08-01: Phase 8 Graphify refresh ran `graphify update apps` and
  `graphify update packages`, merged the scoped outputs back into root
  `graphify-out/graph.json`, refreshed clusters/reports, removed temporary
  nested `apps/graphify-out` and `packages/graphify-out`, and verified key
  contract/API/docs/generator edges against source files.
- 2026-08-01: Phase 8 diff audit reviewed `git status --short`, the complete
  diff, path audits, old-name/proxy/fetch searches, and generated/runtime
  exclusions. No changed vendored files, archived specs, opaque generated SDK
  output, verification runtime storage, old compatibility aliases, OpenAPI
  proxy routes, URL fetchers, operation-server network calls, or live request
  controls were found. The only `docs-storage` path hit was active source
  `apps/api/src/docs-storage-profile.ts`; old-name text in unchanged historical
  generated HTML was not part of the diff.
- 2026-08-01: Next step is the required fresh final-review session for
  `specemit-rebrand-demos-openapi-reference`. Do not archive during Phase 8.
- 2026-08-01: Final review found and fixed one release-blocking demo API issue:
  the public process request schema allowed passthrough fields and
  `processOpenApiDemo` honored caller-supplied `fixtureFileName`. The fix made
  the public request strict, always uses the catalog fixture filename, and moved
  unavailable-fixture coverage to an internal read-failure injection.
- 2026-08-01: Final review checks passed after the fix: `bun test
  tests/integration/demo-openapi-api.test.ts`; `bun test
  tests/contracts/demo-openapi-reference-contract.test.ts
  tests/contracts/contract-router.test.ts tests/contracts/upload-docs-contract.test.ts`;
  `bun run --filter @specemit/contracts check`; `bun run --filter
  @specemit/api check`; `bun run check`; `git diff --check`; `openspec
  validate specemit-rebrand-demos-openapi-reference --strict`; and `bun run
  check:ports`.
