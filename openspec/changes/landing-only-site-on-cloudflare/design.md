# Design

## Context

See proposal.md for motivation. Current state that shapes the approach:

- `apps/docs` is a Next.js 16 app. `/` renders `ProductionLanding` (from `app/upload-demo/production-landing.tsx` and `app/components/landing/*`) and reads `readFeatureFlags()` to decide whether to mount the upload flow. Navigation (`landing-nav.ts`) and the footer (`landing-footer.tsx`) take the flag snapshot; the footer also links to `/docs/sdk-generator` and `/docs/llms`.
- Everything else in `apps/docs` (about 25 route folders, `server/` with ~76 files, `content/`, `auto-generated/`, `tests/`) serves the hosted flow, viewer, worker, docs pages, Ask AI or MCP hosting.
- `@specemit/sdk-generator` exposes `./artifact-worker`, and its `src/node` holds the worker runner and `worker-progress.service*`. The CLI imports only `./node`, `./node/specification`, `./generator/artifact-workflows/scalar` and fixtures. `./artifacts`, `./documentation` and `artifact-process` are consumed by `apps/docs` and by generator tests.
- Repo-level tests (`tests/integration`, `tests/contracts`, `tests/ui`, `tests/e2e`, `tests/helpers`), `scripts/verify-artifact-browser.ts`, the `test:browser` CI step, Turbo env entries and `.env.example` cover the removed surfaces. `scripts/capture-cli-previews.ts` and `scripts/render-cli-walkthrough.ts` write into `apps/docs/public/cli-preview/`, which the landing page keeps using.
- DNS for `specemit.dev` is at GoDaddy. `www` is a CNAME to Railway; the apex uses GoDaddy forwarding.

## Goals / Non-Goals

**Goals:**

- The landing page renders exactly as it does today with every flag off, but with no flag code behind it.
- `apps/docs` builds to a static `out/` directory with no server code.
- One Cloudflare Pages project serves `www.specemit.dev`; Railway project "Variants Projects" ends with no services.
- `packages/cli`, the generator packages and `apps/guide` build and pass their tests unchanged.

**Non-Goals:**

- Redesigning the landing page or changing its copy beyond removing dead links.
- Deleting the R2 bucket or Supabase data used by the old hosted flow (left for the user to remove by hand).
- Moving `specemit.dev` nameservers to Cloudflare or changing the apex forwarding.
- Hosting the developer guide (`apps/guide`); the landing page keeps linking to it through `NEXT_PUBLIC_GUIDE_URL`.

## Decisions

1. **Keep the landing page in `apps/docs` and keep the workspace name.** Renaming the workspace to `apps/site` would touch konsistent rules, migration tests, scripts and the guide README for no behavior gain. Alternative (new `apps/landing` workspace, delete `apps/docs`) was rejected for the same churn.

2. **Move landing-only modules out of `upload-demo/`.** `production-landing.tsx` moves to `app/components/landing/` so that deleting `app/upload-demo/` is a whole-folder delete. `landing-nav.ts`, `landing-footer.tsx` and `ProductionLanding` drop their `features` parameter; the footer drops the `/docs/*` links and the upload link. `HomePage` becomes a server component that renders `ProductionLanding` (client islands stay client).

3. **Static export via `output: 'export'`.** Set `output: 'export'` and `images.unoptimized: true`, remove `rewrites()` and `serverExternalPackages` (unsupported or unused in export). `manifest.ts` gets `export const dynamic = 'force-static'` and an updated CLI description. An `app/not-found.tsx` gives Pages a `404.html`. Alternative (OpenNext on Workers) was rejected: no server routes remain.

4. **Cloudflare Pages with an external-DNS CNAME.** Deploy with `bunx wrangler pages deploy apps/docs/out --project-name specemit --branch main`. Attach `www.specemit.dev` as a Pages custom domain (dashboard or Pages API; wrangler has no domain subcommand). The user changes the GoDaddy `www` CNAME from the Railway target to `specemit.pages.dev`. Alternative (Workers static assets) requires the zone on Cloudflare, which the user declined. Deployment is manual via a root script `deploy:site`; no CI deploy is added in this change.

5. **Delete, don't archive, removed code.** Git history holds the old flow. Removal follows imports outward from deleted entry points, then `bunx knip --no-exit-code` (never `bun run knip`, which deletes files) lists leftover files, exports and dependencies to remove by hand.

6. **Generator scope.** Remove `artifact-worker.ts`, `artifact-worker.schemas.ts`, `artifact-worker-errors.ts`, `worker-progress.service*.ts`, `tests/worker/` and the `./artifact-worker` export. `artifact-process`, `./artifacts` and `./documentation` stay if generator tests or the CLI still use them after `apps/docs` is gone; remove each only when knip shows no consumer and the `sdk-generator-effect-runtime` public-compatibility requirement is not affected.

7. **Tests.** Delete tests whose subject is removed. Keep and adapt `tests/ui/landing-commands.test.ts`, `tests/ui/landing-preview-media.test.ts`, `tests/ui/shared-ui-exports.test.ts`, `tests/migration/*` and `tests/guide/*`. Add one test asserting the static export contains `index.html`, `404.html` and no server output, and that the footer and nav contain no `/docs`, `/demos`, `#upload-docs` or `/projects` links.

8. **Touched code follows the use-effect rule** (project memory). New code here is small (config, a not-found page, a test); existing Effect usage such as `readGuideUrl` stays as is.

## Risks / Trade-offs

- [The GoDaddy CNAME change is outside my access] → The deploy phase stops and asks the user to make the change, then polls DNS and HTTPS before continuing.
- [Deleting Railway "Spec Emit" before DNS settles causes downtime] → Delete only after `dig www.specemit.dev` returns the Pages target and `curl -I https://www.specemit.dev/` returns 200 from Cloudflare (`server: cloudflare`).
- [Static export rejects some Next feature still in use] → Phase 1 builds the export before any removal elsewhere, so failures show up early and in a small diff.
- [Removing generator code breaks the CLI] → Phase 3 runs `bun run --filter @specemit/cli test`, `bun run verify:cli-package` and generator typecheck/tests.
- [Large deletion hides an accidental removal] → Each phase lists deleted paths in its summary; the lead reviews `git diff --stat` per phase.
- [Old hosted links (share links, MCP URLs) now 404] → Accepted; production never enabled them.

## Migration Plan

1. Phases 1-3 land on a branch; `bun run build`, targeted tests and `bun run konsistent` pass.
2. Phase 4 deploys `apps/docs/out` to Pages and checks the `*.pages.dev` URL in agent-browser.
3. Add the custom domain in Pages; the user updates the GoDaddy `www` CNAME.
4. Once DNS and HTTPS check out, delete the Railway "Spec Emit" service.
5. Rollback before step 4: point the CNAME back to `a6ycvips.up.railway.app`. After step 4, roll back by redeploying an earlier Pages deployment (`wrangler pages deployment list` / dashboard rollback).
