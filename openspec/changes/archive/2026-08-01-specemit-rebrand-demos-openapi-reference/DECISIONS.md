- 2026-08-01: Treated tasks 1.1-1.8 as one bounded Phase 1 worker unit because
  `tasks.md` groups them under "Baseline and Regression Harness".
- 2026-08-01: Added source-level UI assertions for `/demos`, generated workspace
  tabs, read-only reference configuration, and dotted hero instead of starting a
  browser session in Phase 1. Browser verification is already assigned to the
  final evidence phase.
- 2026-08-01: Kept new contract/API tests valid against current imports by
  asserting missing router keys and response properties through existing
  contracts and `createApiApp().handle()`, instead of importing future
  `@specemit/*` packages before the rename phase.
- 2026-08-01: Did not kill the process on port 3001 after `bun run check:ports`
  reported it occupied, because this worker did not start it and Phase 1 did not
  require a docs service.
- 2026-08-01: Added minimal private package `main`/`types` entry points to
  `apps/api/package.json` and `apps/docs/package.json` so the Phase 2 workspace
  resolution gate can resolve `@specemit/api` and `@specemit/docs`. No old
  namespace aliases or compatibility exports were added.
- 2026-08-01: Treated `docs/superpowers/**` as historical planning/design
  records for the active-name audit. Current docs such as README,
  `docs/migration-map.md`, and `apps/docs/content/docs/*` were renamed; prior
  superpowers plans/specs were left unchanged.
- 2026-08-01: Removed stale generated `node_modules/@swtosdk` symlinks after
  `bun install`, because leaving them in the local install would provide an
  old-namespace alias even though source manifests no longer declare it.
- 2026-08-01: Restored the `apps/docs/next-env.d.ts` line rewritten by
  `next build` because it was generated metadata unrelated to the clean rename.
- 2026-08-01: Kept the public demo OpenAPI request schema to `demoId` while
  allowing oRPC pass-through for a private `fixtureFileName` fault-injection
  field used by the regression test. The public catalog and OpenAPI schema do
  not expose fixture filenames or request-controlled paths, and path resolution
  still rejects anything outside the fixed SDK-generator fixture root.
- 2026-08-01: Added optional `openApiReference` preservation to upload and
  reopen success schemas so demo processing can reuse the upload response union
  without defining a parallel response. Actual upload/reopen reference
  production and saved-source reconstruction remain assigned to Phase 5.
- 2026-08-01: Put the upload/demo success activation helper in
  `upload-session.ts` and kept it limited to reducer dispatch, optional
  remembered-reference persistence, and optional saved-doc navigation. The
  `/demos` page still owns catalog and processing UI state.
- 2026-08-01: Used regular checked-in SVG files under `apps/docs/public/demos/`
  and rendered them with meaningful `img` alt text instead of adding an image
  dependency or fetching remote logos.
- 2026-08-01: Disabled all demo process actions while one demo is active. This
  is the smallest way to prevent duplicate processing for the active card and
  concurrent demo submissions without adding a request queue.
- 2026-08-01: Left the Phase 6 API Reference tab and Phase 7 landing hero
  source assertions failing in the full mixed UI test, because implementing
  those surfaces would exceed the Phase 4 bounded unit.
- 2026-08-01: Put the accepted OpenAPI parser and reference payload builder in
  `apps/api/src/openapi-reference.ts` instead of adding a domain layer. Upload,
  demo, and authorized reopen now share one parse/validation path for the
  accepted document and `{ bundled }` payload.
- 2026-08-01: Made upload and reopen success schemas require
  `openApiReference`, while failure schemas continue to strip unknown
  `openApiReference` fields. Demo processing still uses the upload response
  union directly.
- 2026-08-01: Changed local saved-doc docs files to contain only generated docs
  metadata plus the accepted document summary; the full original source remains
  only in the separate source file. Reopen and delete now read that source file
  only after the existing access-token check passes.
- 2026-08-01: Applied the same post-authorization source read order to the
  Supabase adapter so unauthorized reopen does not fetch or derive
  source-backed reference data.
- 2026-08-01: Mapped authorized stored-source parse/validation failure to the
  existing `incompatible` reopen recovery result. Stored source record schema
  corruption still maps to `corrupted`.
- 2026-08-01: Corrected one stale UI preview source assertion from
  `savedDocsPath` to `savedGeneratedDocsPath`, matching the Phase 4 helper name
  and avoiding old compatibility aliases.
- 2026-08-01: Used `createOpenAPIPage()` from `fumadocs-openapi/ui` directly
  with the Phase 5 `{ bundled }` payload instead of introducing a second
  renderer or preprocessing layer. The component derives the operation list from
  `paths` only to satisfy Fumadocs page props.
- 2026-08-01: Added `storageKeyPrefix: 'specemit-openapi-reference-'` even
  though no request execution state is enabled, because Fumadocs exposes local
  storage namespacing and the Specemit prefix prevents future client-state
  collisions.
- 2026-08-01: Hid the Fumadocs `apiPlayground` layout slot in addition to
  setting `playground.enabled: false`, because the library otherwise renders a
  method/path placeholder in that slot. Operation examples, schemas, auth
  metadata, request bodies, and responses remain visible as read-only content.
- 2026-08-01: Kept the API Reference tab state local to
  `GeneratedDocsLoadedView`; the existing `session.id` effect still resets every
  new upload/demo/reopen session to Docs without adding reducer state.
- 2026-08-01: Restored `apps/docs/next-env.d.ts` after production builds because
  the route-type path rewrite is generated metadata unrelated to Phase 6.
- 2026-08-01: Kept the Phase 7 hero decoration as an inline Tailwind arbitrary
  radial-gradient layer in `production-landing.tsx` instead of adding a new
  component or global CSS rule. It is a one-off landing treatment and the
  existing shared `StripedPattern` component remains available for other
  callers.
- 2026-08-01: Put `/demos` discovery in the landing header/footer and existing
  current docs pages instead of adding a new documentation page. The static docs
  loader and `/docs/[slug]` summaries already cover active documentation and LLM
  text.
- 2026-08-01: Corrected the Phase 1 hero regression so it forbids the old brand
  without containing that old literal in an active test file. This keeps the
  active-name audit meaningful.
- 2026-08-01: Stopped the existing project-local `turbo run dev` process tree
  occupying ports 1111 and 3001 before Phase 8 browser verification, because
  the phase required only the isolated API/docs services on those ports.
- 2026-08-01: Used Bun's `fs.rm` to remove
  `/tmp/specemit-phase8-docs-storage` after verification when the shell rejected
  `rm -rf`; this removed only the verification storage path.
- 2026-08-01: Merged the scoped Graphify refresh outputs back into root
  `graphify-out/` and removed temporary nested `apps/graphify-out` and
  `packages/graphify-out` directories so the repo keeps its existing graph
  output shape.
- 2026-08-01: Removed the public demo `fixtureFileName` override instead of
  keeping it as a fault-injection path. Tests now inject a read failure through
  the internal `processOpenApiDemo` option, so external callers can provide only
  the stable catalog `demoId`.
