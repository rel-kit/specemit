# Tasks

## 1. Landing page without flags, as a static export

- [x] 1.1 Move `app/upload-demo/production-landing.tsx` to `app/components/landing/production-landing.tsx`; make `app/page.tsx` render it with no `readFeatureFlags` or upload imports. Verify `rg "upload-demo|feature-flags" apps/docs/app/page.tsx apps/docs/app/components/landing` returns nothing.
- [x] 1.2 Drop the `features` parameter from `landingNavigation`, `LandingFooter` and `ProductionLanding`; remove the upload link and the `/docs/sdk-generator` and `/docs/llms` footer links; update `tests/ui/landing-commands.test.ts`, `tests/ui/landing-preview-media.test.ts` and any landing spec to match, and verify they pass with `bun test tests/ui/landing-*.test.ts`.
- [x] 1.3 Set `output: 'export'` and `images.unoptimized: true` in `apps/docs/next.config.ts`, remove `rewrites()` and `serverExternalPackages`; add `dynamic = 'force-static'` and CLI wording to `app/manifest.ts`; add `app/not-found.tsx` in the landing style. Temporarily move every non-landing route out of the build only if needed to confirm the export, and verify `bun run --cwd apps/docs build` writes `apps/docs/out/index.html` and `out/404.html`.
- [x] 1.4 Check the exported page in agent-browser (`bunx serve apps/docs/out` or `python3 -m http.server`) at desktop and mobile widths: hero command copies, previews and video show, no upload/demo/docs links. Stop the server and free the port.

## 2. Remove hosted surfaces from apps/docs and the repo

- [x] 2.1 Delete every route folder under `apps/docs/app` except the landing page, `components/`, `layout.tsx`, `globals.css`, `not-found.tsx`, `manifest.ts`, icons and `opengraph-image.png` (removes `[doc-id]`, `api`, `artifacts`, `demos`, `docs`, `format-schema`, `generated-docs`, `llms*`, `mcp`, `operator`, `projects`, `rpc`, `scalar`, `sdk`, `upload-demo`, `ask-ai.tsx`, `use-ask-ai.ts`, `llm-docs-source.ts`, `feature-flags*`). Verify `bun run --cwd apps/docs typecheck` passes.
- [x] 2.2 Delete `apps/docs/server`, `apps/docs/content`, `apps/docs/auto-generated`, `apps/docs/tests`, `apps/docs/source.config.ts`, `mdx-components.tsx` and unused `public/` folders (`openapi/`, `demos/`, `persistence/`, hero images not referenced). Remove landing components only the hosted flow used (`recent-projects.tsx`, `remembered-docs.tsx`) and trim `tools/clarity.ts` events to landing ones. Verify `bun run --cwd apps/docs build` still produces `out/index.html`.
- [x] 2.3 Update `apps/docs/package.json` scripts (drop `worker:artifacts`, `test:artifacts`, `artifacts:cleanup`, `test:effect`; `dev` becomes `next dev -p 3001`; `start` serves `out/`) and remove dependencies with no remaining import (`bunx knip --no-exit-code`, never `bun run knip`); run `bun install` and verify `bun run --cwd apps/docs build` and `typecheck` pass.
- [x] 2.4 Delete repo tests and helpers for removed surfaces (`tests/integration/*` except `docs-content` only if it no longer applies, `tests/contracts/*`, `tests/e2e/*`, `tests/ui/upload-docs-*`, `cloud-links`, `demo-openapi-reference-ui`, `artifact-workflow`, `tests/helpers/{next-docs-api-client,upload-docs-*}.ts`), `scripts/verify-artifact-browser.ts` and the root `test:browser` script; update `tests/migration/*` expectations that name removed paths. Verify `bun test tests/migration tests/ui tests/guide` passes.
- [x] 2.5 Remove the three cloud flags from `turbo.json`, `.env.example` and the README (replace the flags section and hosted-flow docs with the landing-only site and `deploy:site`); update `.github/workflows/artifacts.yml` (drop `./apps/docs/server/api` and removed test dirs from the test step, drop `test:browser` and the cloud-flag build comment). Verify `rg -n "SPECEMIT_CLOUD|cloudUpload|cloudViewer|cloudWorker" --glob '!openspec/**' --glob '!repos/**' --glob '!bug-fix-reports/**'` returns nothing.
- [x] 2.6 Add a test (for example `tests/ui/landing-static-export.test.ts`) asserting the export has `index.html` and `404.html`, no `server/` or API output, and no links to `/docs`, `/demos`, `/projects` or `#upload-docs`; verify it passes after a build.

## 3. Remove the generator worker runner

- [x] 3.1 Delete `packages/sdk-generator/src/node/{artifact-worker.ts,artifact-worker.schemas.ts,artifact-worker-errors.ts,worker-progress.service.ts,worker-progress.service.types.ts}`, `packages/sdk-generator/tests/worker/` and the `./artifact-worker` export; fix `src/node/index.ts` and any re-exports. Verify `bun run --filter @specemit/sdk-generator typecheck` passes.
- [x] 3.2 Run `bunx knip --no-exit-code` and remove generator files, exports and dependencies that lost their last consumer with `apps/docs` gone (candidates: `artifact-process*`, `./artifacts`, `./documentation`, `scripts/benchmark-artifacts.ts`, the root `benchmark:artifacts` script and its CI steps), keeping anything the CLI, generator tests or the `sdk-generator-effect-runtime` spec rely on. Verify `bun run --filter @specemit/sdk-generator test`, `bun run --filter @specemit/cli test` and `bun run verify:cli-package` pass.
- [x] 3.3 Run `bun run konsistent`, `bun run typecheck` and `bun run build` at the root and verify all pass.

## 4. Cloudflare Pages deploy and Railway shutdown

- [x] 4.1 Add a root `deploy:site` script (`bun run --cwd apps/docs build && bunx wrangler pages deploy apps/docs/out --project-name specemit --branch main`), create the Pages project if missing, deploy, and verify `https://specemit.pages.dev/` returns 200 and renders the landing page in agent-browser.
- [x] 4.2 Add `www.specemit.dev` as a custom domain on the Pages project; give the user the exact GoDaddy record (`www` CNAME → `specemit.pages.dev`, replacing `a6ycvips.up.railway.app`) and wait for them to confirm the change.
- [x] 4.3 Verify cut-over: `dig +short www.specemit.dev` no longer returns a Railway host, `curl -sI https://www.specemit.dev/` returns 200 with `server: cloudflare`, the Pages domain status is active, and a removed path such as `/projects/x` returns 404.
- [x] 4.4 Delete the Railway service "Spec Emit" in project "Variants Projects" and verify the project lists no services or volumes; then confirm `https://www.specemit.dev/` still returns 200.

## Workflow follow-up

- Archive the change once phase 4 is verified, retiring the five removed capability specs.
- Optional, by the user: delete the old R2 bucket and Supabase data used by the hosted flow.
