## 1. Baseline Inventory

- [x] 1.1 List every active import of `@specemit/contracts`, `@specemit/api`, `apps/api`, `createApiApp`, `NEXT_PUBLIC_API_URL`, and `elysia`.
- [x] 1.2 Run the current targeted API route tests to capture preserved behavior before moving code.
- [x] 1.3 Identify Elysia-only tests for `GET /` and `GET /ex` and mark them for deletion or replacement.

## 2. Next.js API Runtime

- [x] 2.1 Move retained API schemas, exported types, and OpenAPI document helpers from `packages/contracts` into `apps/docs` server-local modules.
- [x] 2.2 Move reusable API business logic from `apps/api/src` into `apps/docs` server-local modules without changing response semantics.
- [x] 2.3 Add Next.js route handlers for `GET /docs/demos`, `POST /docs/demos/process`, `POST /sdk/generate`, and `POST /format-schema`.
- [x] 2.4 Add a Next.js catch-all RPC route for upload-docs saved-document operations.
- [x] 2.5 Keep `GET /` owned by the existing Next.js page and do not recreate `GET /ex`.

## 3. Clients And Tests

- [x] 3.1 Update the docs ORPC client to default to same-origin `/rpc`.
- [x] 3.2 Update app imports and tests to use app-local schemas/types instead of `@specemit/contracts`.
- [x] 3.3 Convert API integration tests from `createApiApp().handle(...)` to Next route-handler or shared-handler calls.
- [x] 3.4 Add or update tests proving invalid input, generation failures, demo processing, upload persistence, saved-doc reopen/delete, and schema formatting still behave the same.

## 4. Workspace Cleanup

- [x] 4.1 Remove `apps/api` from the active workspace and delete its package files after callers are migrated.
- [x] 4.2 Remove `packages/contracts` from the active workspace and delete its package files after callers are migrated.
- [x] 4.3 Remove `elysia`, `@specemit/contracts`, and obsolete API-service config from manifests, lockfile, Next transpile config, docs, and environment examples.
- [x] 4.4 Run `bun run konsistent` because first-party workspaces are removed.

## 5. Verification

- [x] 5.1 Run targeted Bun tests for migrated route behavior and contract/schema coverage.
- [x] 5.2 Run `bun --filter @specemit/docs run typecheck` and `bun --filter @specemit/docs run build`.
- [x] 5.3 Run workspace checks needed after package removal, including `bun run konsistent:validate`, `bun run konsistent`, and dependency/import scans.
- [x] 5.4 Verify the upload/demo UI flow with agentbrowser against the Next.js docs service, then stop any service started for verification.
