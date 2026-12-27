## Context

See `proposal.md` for motivation. Today `apps/api/src/index.ts` owns the Elysia server and imports validation/router definitions from `@specemit/contracts`; `apps/docs` calls that server through `NEXT_PUBLIC_API_URL` and an ORPC client. `apps/docs` already has Next.js route handlers, so the smallest runtime boundary is to move retained API handlers into `apps/docs` and delete the extra workspace/package.

## Goals / Non-Goals

**Goals:**
- Make `apps/docs` the only service needed for the product UI and retained API routes.
- Preserve existing request/response behavior for upload, demos, saved docs, SDK generation, and schema formatting.
- Remove `apps/api`, `packages/contracts`, and their workspace dependencies after callers move.
- Keep route tests runnable without binding a long-lived port.

**Non-Goals:**
- Redesign the upload, persistence, demo, SDK generation, or schema formatting behavior.
- Add a new API framework, gateway, or contract publishing package.
- Preserve Elysia-only exploration routes `GET /` and `GET /ex`.

## Decisions

### Move server modules into `apps/docs`

Move the reusable modules from `apps/api/src` into an app-local server area under `apps/docs`, then expose thin Next.js route handlers for the retained routes. Keep business logic in ordinary functions so tests can call it without starting `next dev`.

Alternative considered: keep `apps/api` as a library-only workspace. Rejected because the request is to get rid of the app, and a library workspace would keep the same boundary under a different name.

### Keep ORPC app-local for saved-docs operations

Retain the existing ORPC handler pattern for `/rpc/*`, but relocate its router, schemas, and types into `apps/docs`. The contract package disappears; app code imports local schemas/types instead.

Alternative considered: replace ORPC with hand-written fetch clients now. Rejected because it increases behavioral churn while solving a different problem.

### Default browser API calls to same origin

Change the docs client default from `http://localhost:1111` to same-origin routes. Keep injectable fetch/client options in tests so integration coverage can run against handlers directly.

Alternative considered: keep `NEXT_PUBLIC_API_URL` as the normal default. Rejected because it preserves the two-service development model this change removes.

### Delete Elysia exploration endpoints

Do not recreate `GET /` or `GET /ex` in Next.js. `GET /` already belongs to the product homepage, and `/ex` is an internal generator smoke route covered better by targeted SDK generator tests.

Alternative considered: move them under `/api/*`. Rejected because no product workflow depends on them.

## Risks / Trade-offs

- Route-handler request parsing differs from Elysia body parsing -> cover each retained route with direct `Request`-based tests.
- Moving schemas out of `@specemit/contracts` can break many imports at once -> migrate imports first to app-local modules, then delete the package.
- Next.js build may pull server-only SDK generation code into client bundles if imports cross boundaries -> keep moved modules under server-only paths and audit client imports.
- Removing `NEXT_PUBLIC_API_URL` as the default changes deployment assumptions -> document any remaining optional override only if implementation keeps one.

## Migration Plan

1. Move API business modules and schemas into `apps/docs` server-local files.
2. Add Next.js route handlers for retained routes and update the docs client to same-origin defaults.
3. Convert integration tests from `createApiApp().handle(...)` to route-handler or shared-handler calls.
4. Remove `apps/api`, `packages/contracts`, Elysia dependencies, contract-package imports, TypeScript references, and Next transpile config entries.
5. Update docs and environment examples to describe a single `apps/docs` service.
6. Run targeted route tests, docs typecheck/build checks, and workspace consistency checks.

Rollback before deployment is a git revert of the migration. After deployment, rollback means restoring the previous two-service workspaces and `NEXT_PUBLIC_API_URL` configuration from the reverted commit.
