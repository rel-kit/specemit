# Decisions

## 2026-08-05

- Treated the untracked `openspec/changes/replace-elysia-apis-with-nextjs-apis/` directory as related setup state because it is the selected active OpenSpec change and no other dirty paths were present.
- Dispatched phase 1 tasks `1.1` through `1.3` as one bounded worker unit because they are baseline discovery and test-inventory tasks that should share one captured snapshot.
- For phase 1 inventory, treated active source/test/config files as the authoritative scan scope and excluded historical plans, archived OpenSpec changes, vendored repos, `.git`, and `node_modules`; those historical references are not active imports or runtime dependencies.
- Used one focused `bun test` command for current API route behavior instead of starting services, because the existing tests exercise `createApiApp().handle(...)` directly and avoid port cleanup.
- Marked the existing `GET /` and `GET /ex` assertions for deletion rather than replacement because the accepted spec explicitly removes those Elysia-only exploration routes and keeps `GET /` owned by the Next.js page.
- For phase 2, copied retained contract and API modules into `apps/docs/server/api` instead of deleting the old workspaces, because tasks `4.1` and `4.2` explicitly own workspace deletion later.
- Added only thin Next.js route files under `apps/docs/app` and kept callable handler functions in `apps/docs/server/api/routes.ts`, so tests can verify behavior without starting a port-bound service.
- Replaced `Bun.Glob` in the moved docs-server SDK file listing helper with a small `node:fs/promises` walk, because Next route handlers should not depend on a Bun global when stdlib covers the same behavior.
- Added the moved server dependencies to `apps/docs/package.json` and updated only the docs workspace metadata in `bun.lock`; skipped unrelated lockfile dependency upgrades from a full refresh.
- For phase 3, derived the default docs RPC URL from `globalThis.location.origin` plus `/rpc` instead of using a raw relative URL, because `@orpc/client` parses the configured URL with `new URL(...)` and rejects `"/rpc"` in tests.
- Kept the optional `url` parameter on `createDocsOrpcClient` for tests and non-browser callers, but removed `NEXT_PUBLIC_API_URL` from the default browser workflow.
- Added a small `tests/helpers/next-docs-api-client.ts` helper instead of repeating `handleUploadDocsRpc` wiring across migrated tests.
- Updated the docs-content test's stale SDK fixture expectation to the current docs copy while converting its upload-generation call to the Next RPC handler.
- For phase 4, deleted the root `src/index.ts` service shim along with `apps/api` because it only re-exported and started the removed Elysia app.
- Updated migration/docs-content guard tests to assert the smaller active workspace set and docs-owned API runtime instead of keeping negative references to removed package names.
- For phase 5, did not patch implementation code in the verification-only worker after `next build` and agent-browser exposed a Turbopack bundling failure; per iterator rules, the next same-directory unit should be a bounded repair and recheck for tasks `5.2` and `5.4`.
- For the phase 5 repair, fixed the shared generator runtime instead of adding a docs-only workaround, because the failing Next route handlers need programmatic SDK generation under a Node-compatible Next runtime.
- Kept the required `bun --filter @specemit/docs ...` failures recorded and used package-local `bun run typecheck`/`bun run build` from `apps/docs` as the equivalent verification because this Bun setup still does not match the workspace filter.
- Left non-fatal Turbopack warnings about dynamic client-source lookup/NFT tracing as follow-up debt because build and the upload/demo flows pass, and removing those warnings would require a broader generator packaging cleanup outside the bounded repair.
- For the final-review lockfile repair, restored unchanged package resolutions from the diff base instead of running another resolver refresh, because the moved docs API dependencies already existed in the base lock through `apps/api`/`packages/contracts` and only obsolete workspace/Elysia records needed removal.
