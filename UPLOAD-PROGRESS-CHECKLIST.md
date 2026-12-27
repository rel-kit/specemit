# Upload progress implementation checklist

## Scope and decisions

Refresh after server acceptance reconnects to the same durable job. All home uploads use the existing background worker. Progress is a saved snapshot with bounded milestones, delivered through authenticated oRPC SSE; inspection remains a recovery fallback. Reuse existing dependencies and storage. Show real stages/counts, SDK skips/warnings, cancellation, retry, and connection status. No artificial percentages or ETA.

File-byte resumption and exact mid-generation worker-crash checkpoints are out of scope. Worker replacement retains the existing retry/prepared-output recovery behavior. Browser recovery credentials are saved before submission; idempotent submission prevents duplicate jobs after a lost response. An interrupted transfer that was never accepted asks the user to select the file again.

## 1. Durable acceptance and progress contract

- [x] Define validated progress snapshots: revision, file metadata, stage, timestamps, bounded milestones, optional real counts, SDK outcome.
- [x] Add optional client-created recovery credentials to submission; authorize and deduplicate retries, reject changed content for the same reference, repair queue insertion on replay.
- [x] Preserve compatibility with existing callers and stored jobs; authorize all job reads and mutations.
- [x] Test lost-response recovery, concurrent duplicate submission, changed input, wrong credentials, cancellation/retry, and legacy jobs.

## 2. Generator and worker reporting

- [x] Report validation, operation discovery, SDK outcome, docs generation, and final saving from real work boundaries.
- [x] Carry cumulative progress across the child-process boundary so fast milestones survive polling; expose real page counts where available.
- [x] Persist progress promptly with throttled counters; preserve lease/cancellation CAS safety and terminal-state ordering.
- [x] Test fixture-backed generation, SDK skip/fallback, bounded history, monotonic revisions, worker replacement, and prepared-output publication.

## 3. Live transport and refresh recovery

- [x] Add authenticated oRPC watch snapshots with immediate initial state, subsequent revisions, heartbeat/reconnect support, and disconnect cleanup independent of generation.
- [x] Save recovery reference before upload; use one durable home-upload path; restore existing jobs without resubmitting.
- [x] Reconnect with backoff and inspect fallback, ignore stale revisions, distinguish connection errors from job failures, and handle terminal results once.
- [x] Test stream authorization, initial/terminal snapshots, disconnect without cancellation, refresh/lost response, and transient failures.

## 4. Progress component

- [x] Compose responsive Upload → Validate → Generate → Save → Ready stages with filename, discovered metadata, elapsed time, current action, bounded activity, and truthful progress.
- [x] Display queued/reconnecting/failed/cancelled/skipped states; provide cancellation/retry/start-another controls without duplicate submissions.
- [x] Keep activity following latest unless scrolled up, support jump-to-latest, keyboard access, restrained live announcements, and reduced motion.
- [x] Verify desktop/mobile rendering and refresh/recovery through agent-browser using local services and real fixtures.

## 5. Final verification

- [x] Run targeted Bun regression tests for changed API/generator/UI behavior and affected existing tests.
- [x] Run docs/generator TypeScript checks and React Doctor; fix new issues.
- [x] Review full diff for authorization, data retention, race conditions, compatibility, and unrelated edits.
- [x] Document deployment requirements (enabled background ingestion, running worker, shared storage, proxy streaming/timeouts) and any checks unavailable locally.
- [x] Stop all services/browser sessions started for verification and record final results below.

## Deployment requirements

- Enable `ARTIFACT_INGESTION_ENABLED=true` and leave project rollout enabled. All home uploads now depend on the background ingestion worker; there is no synchronous fallback in the home UI.
- Local development: `bun run dev` (or `bun run --filter @specemit/docs dev`) now starts Next.js and the worker together through Bun’s parallel runner. Restart an already-running dev command once to load this change. `dev:web` is intentionally web-only.
- Production: run `bun run --filter @specemit/docs worker:artifacts` alongside the API with the same storage configuration. Local storage requires the same shared directory; production R2 requires the same bucket/profile.
- Deploy the API and worker changes together. Old job records load with default progress/revision values; old workers must not overwrite new progress fields during a mixed rollout.
- `/rpc/artifacts/watchUpload` uses authenticated SSE over the existing RPC route. Disable proxy buffering; allow streaming responses. The route sends `Cache-Control: no-store, no-transform` and `X-Accel-Buffering: no`. oRPC sends keepalive comments, and unchanged snapshots refresh the client heartbeat every 15 seconds. The browser reconnects after 30 seconds without a snapshot and inspects on each retry, backing off to 10 seconds.
- Progress history is capped at 24 milestones. Counter updates are coalesced at 1 Hz; watch reads shared storage at 1 Hz per viewer. No Redis, WebSocket service, new queue, or new runtime dependency was added.
- Actual production proxy behavior, R2 operation costs under concurrent viewers, and production deployment were not exercised in this local task.

## Verification results

- **Final targeted tests: 18 passed, 0 failed (118 assertions).** Command: `bun test apps/docs/server/api/ingestion-jobs.spec.ts apps/docs/server/api/project-request-boundary.spec.ts apps/docs/app/upload-demo/upload-progress.spec.tsx packages/sdk-generator/src/generator/artifact-workflows/__tests__/upload-progress.spec.ts`.
- **Broader regression run: 52 passed, 2 existing failures.** Included upload contracts, validation, preview, artifact API, upload state, landing, and generator process tests. The failures in `tests/integration/upload-docs-validation.test.ts` expect `default.types.ts` / `types/shared.ts`, while the current generator emits `resources/collision/collision.types.ts` and `types/tree.ts`. For both fixtures, running the HEAD version of the preview implementation produced artifacts identical to the updated implementation. These unrelated expectations were not modified.
- **TypeScript:** docs and SDK-generator typechecks passed. **Formatting:** `bun run check:format-changed` and `git diff --check` passed.
- **React Doctor:** reviewed diagnostics rather than suppressing them. It flags nested asynchronous timer cleanup and state updates in the upload effect, but the effect explicitly clears the watchdog, aborts requests, and resolves/clears backoff timers through the abort listener; snapshot/state updates check the abort signal. Other warnings are repeated property access and a pre-existing barrel import in `production-landing.tsx`. No scanner configuration was changed.
- **Browser verification with agent-browser:** uploaded a real fixture, refreshed a queued job without changing its ID, cancelled/retried it, and opened the completed project. Uploaded a temporary 2,500-operation spec, refreshed during SDK generation, restored the same ID/stage/milestones/elapsed time, and observed completion. Inspected desktop and 390px mobile screenshots; no horizontal overflow. Malformed JSON produced a persistent failure with a frozen timer and retry/start-another controls; starting another upload reset the form.
- **Browser network faults:** used browser-level interception to abort submission before acceptance and verified the missing-upload recovery view. Submitted that exact saved recovery reference through the API without delivering the response to the hook, then refreshed and recovered the same accepted job. Aborted the watch endpoint at the browser network layer and verified inspection fallback still opened the completed project. Earlier window.fetch overrides were not relied on, because the RPC client can capture fetch at construction.
- Tests cover old records, expired worker leases, prepared-output publication after storage recovery, rejection of cancellation during saving, cancellation fencing in-flight progress, SDK skips/warnings, real page counts, bounded history, authorization, stream disconnects, and terminal snapshots.

- **Cleanup:** closed the named agent-browser session and stopped the development server and worker started for verification; port 3001 is free. Changes remain uncommitted.

## Follow-up: queued upload with no worker

- [x] Confirmed the running Next.js dev server had no worker. Its saved job was under `/tmp/specemit-project-storage`; using the agent shell's different temporary directory would not recover it.
- [x] Processed the existing `ksa-geidea-checkout-openapi.yaml` job in its original storage without re-uploading; verified state `succeeded`, phase `complete`.
- [x] Changed the docs `dev` command to `bun run --parallel dev:web worker:artifacts`, so both root Turbo dev and the filtered docs dev command start the worker with the same environment as Next.js.
- [x] Added and passed `bun test apps/docs/server/dev-startup.spec.ts`: both children receive the same storage configuration, and a web failure terminates the worker.
- [x] Docs TypeScript check passed. The one-shot recovery worker exited; the user's existing dev server was left running.

## Follow-up: minimum visible stage duration

- [x] Pace fresh uploads and retries in the frontend, with at least 1.5 seconds per visible stage, including Ready before navigation. Start timing after React displays each stage; never skip stages when backend updates arrive together.
- [x] Keep backend work unrestricted. Show failures/cancellation immediately, and open restored completed jobs without replaying the animation.
- [x] Reveal activity as its stage becomes visible; hide start-another while catching up.
- [x] Added deterministic timing coverage and a rendering regression for fast completion. Docs typecheck passed; React Doctor reports the previously reviewed streaming-effect diagnostics, with no pacing diagnostics.
- [x] Browser verified with a real fixture: Upload 1.538s, Validate 3.022s, Generate 1.532s, Save 1.535s, Ready 1.734s, followed by automatic project navigation.
- [x] Closed the verification browser; left user-owned development services running.

## Follow-up: MCP generation and download recovery

- [x] Route hosted MCP publication and project MCP downloads through durable artifact jobs, including small specs. Reuse completed artifacts and the existing worker/cache.
- [x] Add authenticated `artifacts.watchJob` SSE snapshots, terminal replay, and polling fallback. Pass artifact event streams through the HTTP boundary without JSON decoding or proxy buffering.
- [x] Save download request intent before submission. On refresh, idempotently recover the same request and download its saved artifact; retain intent until browser download handoff. Restore the MCP tab in the same browser tab.
- [x] Show persisted generation phases and download preparation/loading status; keep cancellation/failure handling and prevent concurrent actions.
- [x] Verification: 14 targeted tests passed (138 assertions), including the real HTTP SSE route, authorization, reconnect to completed jobs, durable worker recovery, caching, publication activation, and request boundaries. Docs TypeScript passed.
- [x] Browser: enable hosted MCP, refresh during publication, recover enabled MCP; interrupt artifact loading, refresh, recover the pending download; block SSE and verify polling fallback; unblock and verify HTTP 200 SSE plus `generated-api-mcp.zip` browser handoff. No pending download record remained after handoff.
- Download recovery reuses server-generated output. An interrupted HTTP transfer fetches the saved artifact again; this does not implement byte-range resumption or track completion in the browser's download manager.
- Project MCP generation now requires the artifact worker for all spec sizes. The standalone unsaved artifact workbench retains its existing synchronous behavior.
