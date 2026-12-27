## Why

The project currently splits public API behavior across a standalone Bun/Elysia app and a separate shared contract package, while the user-facing product already lives in `apps/docs` on Next.js. Collapsing API routes into Next.js removes an extra runtime, port, workspace, and contract package without adding user-facing API surface.

## What Changes

- **BREAKING** Remove the standalone `@specemit/api` Elysia workspace and its `elysia` runtime dependency.
- **BREAKING** Remove the `@specemit/contracts` workspace as a first-party package dependency and move any still-needed request/response schemas into the Next.js app boundary.
- Serve the existing demo, upload-docs, saved-docs, SDK generation, schema-formatting, and ORPC-compatible docs APIs from Next.js route handlers in `apps/docs`.
- Keep existing public route paths and response semantics unless a task explicitly marks an internal-only route for deletion.
- Delete Elysia-only exploration routes such as `GET /` and `GET /ex` instead of recreating them over the Next.js product page.
- Update local development, tests, docs, and workspace configuration so the docs app is the only web/API service developers start for this product surface.

## Capabilities

### New Capabilities
- `nextjs-api-runtime`: Defines the Next.js-owned API runtime boundary, preserved route behavior, and removal of the standalone Elysia service and shared contract package.

### Modified Capabilities
- `specemit-product-identity`: Updates the active-workspace requirement so the current Specemit workspace set no longer includes the deleted API and contracts packages.

## Impact

- Affected workspaces: root workspace config, `apps/docs`, `apps/api`, `packages/contracts`, and any package manifests or TypeScript project references that import them.
- Affected runtime routes: `/docs/demos`, `/docs/demos/process`, `/rpc/*`, `/sdk/generate`, `/format-schema`, and any retained upload or saved-doc ORPC operations.
- Affected tests: API boundary integration tests, docs upload/demo flows, SDK generation route tests, typecheck/lint/check scripts, and workspace consistency checks.
- Affected docs/configuration: API service docs, verification docs, environment examples, Next.js transpile configuration, and local service instructions.
