# Proposal

## Why

Specemit is now a CLI product. The hosted upload flow, hosted viewer and background worker are switched off in production and are no longer part of the plan, yet `apps/docs` still carries them: dozens of routes, R2/Supabase storage, job queues and a Railway server that runs at all times just to serve one landing page. Shrinking the site to the CLI landing page lets it ship as static files on Cloudflare and retires the last Railway service.

## What Changes

- **BREAKING** Remove the hosted upload flow, hosted viewer, editing, sharing, publishing, project MCP hosting and curated demos from `apps/docs`: every page except `/` (projects, artifacts, upload-demo, sdk, scalar, mcp, format-schema, generated-docs, operator, demos, `[doc-id]`, docs content pages, `llms.txt`/`llms-full.txt`/`llms.mdx`, Ask AI) and every API route (`app/api`, `app/rpc`, `app/mcp`).
- **BREAKING** Remove `apps/docs/server` (artifact jobs, ingestion jobs, object stores, R2/local/Supabase persistence, hosted MCP, rate limiting, observability, maintenance, the artifact worker entry point).
- **BREAKING** Remove the three cloud feature flags (`NEXT_PUBLIC_SPECEMIT_CLOUD_UPLOAD`, `NEXT_PUBLIC_SPECEMIT_CLOUD_VIEWER`, `SPECEMIT_CLOUD_WORKER`) and the code that reads them. The landing page always renders its CLI-only form.
- Remove the generator's background worker runner (`artifact-worker*`, `worker-progress.service*`, `tests/worker`, the `./artifact-worker` package export). Generator code that loses its last consumer goes too; the CLI, generator packages and `apps/guide` keep working unchanged.
- Remove tests, fixtures, scripts, CI steps, Turbo env entries, `.env.example` entries and README sections that exist only for the removed surfaces; drop dependencies that become unused.
- Build the landing page as a static export and deploy it to Cloudflare Pages; point `www.specemit.dev` at it with a CNAME at the current DNS host (GoDaddy).
- After Cloudflare serves `www.specemit.dev`, delete the last Railway service ("Spec Emit" in project "Variants Projects"). The worker, MinIO Bucket/Console, an unrelated vector DB and their volumes were already deleted on 2026-11-24.

## Capabilities

### New Capabilities

- `landing-site-hosting`: The product site is a static CLI landing page served from Cloudflare at `www.specemit.dev`, with no server runtime, API routes or secrets.

### Modified Capabilities

- `specemit-product-identity`: The landing page requirement drops the flag-dependent upload/demo/remembered-docs entry points; the persisted-identifier requirement loses the remembered-docs cookie and local documentation storage, which no longer exist.
- `cloud-feature-flags`: Retired. Every requirement is removed together with the flags.
- `nextjs-api-runtime`: Retired. The site has no product API routes.
- `editable-generated-docs`: Retired. Projects, editing, saving and replacement uploads are removed.
- `generated-openapi-reference`: Retired. The hosted API Reference view and its payload are removed.
- `curated-openapi-demos`: Retired. The demo catalog API and pages are removed.

## Impact

- **Code:** most of `apps/docs` (app routes, `server/`, `content/`, `auto-generated/`, `tests/`), `packages/sdk-generator/src/node` worker files and their export, `tests/{integration,contracts,ui,e2e,helpers}` files covering removed routes, `scripts/verify-artifact-browser.ts` and similar route-only scripts.
- **Config:** `apps/docs/next.config.ts` (static export), `apps/docs/package.json` scripts, `turbo.json` env lists, `.env.example`, `.github/workflows/artifacts.yml`, `knip.json`, README.
- **Dependencies:** oRPC, Scalar React client, MCP client, Supabase/R2 SDKs, fumadocs/MDX and others used only by removed code (confirmed with `bunx knip --no-exit-code`).
- **Infrastructure:** new Cloudflare Pages project; GoDaddy `www` CNAME changes from Railway to `<project>.pages.dev` (a change the user makes at GoDaddy); Railway project "Variants Projects" ends empty. The R2 bucket holding old uploads is left in place and is out of scope.
- **Users:** saved projects, share links and hosted MCP URLs stop working. Nothing in production enables them today.
