## 1. Baseline and Regression Harness

- [x] 1.1 Record `git status --short`, the current source revision, and unrelated changes in `plans/evidence/specemit-rebrand-demos-openapi-reference/`, preserving the user-owned `GeneratedApiClient.ts` and `ide-example.tsx` deletions if they are still present.
- [x] 1.2 Run and record the existing targeted contract, upload, persistence, docs UI, workspace, public compatibility, parity, and `bun run check` baselines; distinguish pre-existing failures from feature regressions.
- [x] 1.3 Add failing migration coverage for all seven `@specemit/*` workspace names, import resolution, visible active-path old-name exclusions, new cookie/local/temp identifiers, and generated banner identity.
- [x] 1.4 Add failing contract coverage for demo schemas and list/process route metadata plus `openApiReference` on upload and reopen successes and its absence on failures.
- [x] 1.5 Add failing API coverage for stable safe catalog output, both approved fixtures, exact-ID lookup, `demo_not_found`, `demo_unavailable`, no attribution-URL fetch, and reuse of generation/persistence behavior.
- [x] 1.6 Add failing persistence coverage proving authorized JSON and YAML reopen reconstructs reference data, unauthorized reopen reveals none, corrupted source maps to the existing recovery result, and no duplicate reference document is stored.
- [x] 1.7 Add failing UI coverage for `/demos` states, session activation, the third generated-workspace tab, contained reference failures, explicitly disabled request execution, and the dotted hero.
- [x] 1.8 Add `tests/e2e/demo-openapi-workflow.test.ts` using the real contract client, `createApiApp().handle()`, isolated local persistence, and cleanup that runs on failure; prove its first missing-behavior assertion fails.

## 2. Clean Specemit Rename

- [x] 2.1 Rename the root, API, docs, contracts, UI, SDK generator, and SDK generator templates manifests and every active workspace dependency to their approved `@specemit/*` mapping.
- [x] 2.2 Update active imports, exports, TypeScript references, package filters, scripts, Shadcn aliases, tests, package metadata, OpenAPI contract title, and runtime identity constants without adding old-namespace aliases.
- [x] 2.3 Rename the remembered-doc cookie, default local persistence directory, and first-party temporary-directory prefixes to Specemit and assert the old cookie/directory are neither read nor copied.
- [x] 2.4 Update active product copy, README/package documentation, metadata, generated banners/references, and direct generated-brand assertions while leaving the declared historical paths unchanged.
- [x] 2.5 Run `bun install` to regenerate workspace lockfile entries, then run `bun run konsistent:validate` and `bun run konsistent` for the reshaped workspace identities.
- [x] 2.6 Run renamed workspace resolution, dependency-direction, shared UI export, public compatibility, persisted-identifier, and active-name audit tests until the phase gate passes.
- [x] 2.7 Compare pre/post generated artifacts for every positive parity fixture, reject non-name changes, update the compact baseline only with `UPDATE_SDK_PARITY_BASELINE=1 bun test packages/sdk-generator/test/parity/parity.spec.ts`, and record the reviewed name-only audit.

## 3. Curated Demo Contracts and API

- [x] 3.1 Add the public demo schema/type, exact process input, typed demo issues, response reuse, and `docs.demos.list`/`docs.demos.process` oRPC and OpenAPI route definitions under `packages/contracts`.
- [x] 3.2 Make the demo contract/router tests pass and verify public metadata validation, exact HTTP paths, operation IDs, and response unions.
- [x] 3.3 Add the two-entry `apps/api` catalog with stable public projection and fixed private fixture filenames for Petstore 3.0.2 JSON and Atlas 3.1.0 YAML.
- [x] 3.4 Resolve catalog fixtures below the existing SDK-generator fixture root, map them to the current upload request shape, and call `generateDocsFromUpload` with the existing persistence adapter.
- [x] 3.5 Map unknown and unreadable fixtures to blocking `demo_not_found` and `demo_unavailable` issues without leaking paths or raw exceptions; retain existing typed validation/generation/storage failures.
- [x] 3.6 Bind list/process handlers to the existing Elysia contract router and make the demo API tests pass, including deterministic ordering, safe public shape, no public URL fetch, and both OpenAPI versions.

## 4. Curated Demo Page

- [x] 4.1 Extend the docs oRPC client with only the demo list/process procedures and extract one narrow upload/demo success-to-session helper if reducer, cookie, and navigation logic would otherwise duplicate.
- [x] 4.2 Add small checked-in local SVG marks with meaningful accessible labels or fallbacks for the two approved demo cards.
- [x] 4.3 Build `/demos` with the existing shared UI primitives, responsive cards, safe source links, and accessible loading, empty, processing, failure, retry, and success announcements.
- [x] 4.4 Disable duplicate processing for the active card and route a success through the existing generated-session, renamed remembered-reference, and saved-doc navigation behavior.
- [x] 4.5 Make the demo page UI tests pass at desktop and mobile layouts without fake fallback catalog data or horizontal overflow.

## 5. Shared OpenAPI Reference Contract and Persistence

- [x] 5.1 Recheck Bun resolution and peer constraints for `fumadocs-openapi` 11.2.2, `fumadocs-ui`/direct `fumadocs-core` 16.14.0, and required peers; stop and revise the design if the exact matched set no longer resolves.
- [x] 5.2 Add the shared `{ bundled: Record<string, unknown> }` reference schema/type to upload and reopen success contracts only, letting demo success inherit the upload response union.
- [x] 5.3 Extract the minimum shared accepted-source parser/payload builder and use it to return the exact validated document from successful JSON and YAML uploads without altering current validation limits.
- [x] 5.4 After existing private-reference authorization, reconstruct the reference payload from the separately stored original source and map parse failure to the current incompatible/corrupted saved-doc behavior.
- [x] 5.5 Prove through storage-adapter assertions that reference data is not persisted as a second document copy and unauthorized reopen returns no source-derived payload.
- [x] 5.6 Make the upload, demo, contract, persistence, preview, and JSON/YAML reference-fidelity tests pass for operations, parameters, bodies, responses, examples, security, schemas, media types, and internal `$ref` objects.

## 6. Read-Only API Reference UI

- [x] 6.1 Pin the verified Fumadocs OpenAPI/UI/core and peer set through Bun and import the supported OpenAPI preset CSS through the existing global Tailwind boundary.
- [x] 6.2 Add a focused client reference component using the supported bundled payload API, current theme conventions, a Specemit storage prefix if needed, and `playground.enabled: false` explicitly.
- [x] 6.3 Contain reference renderer errors and missing legacy payloads within the reference pane so Docs and Code stay usable.
- [x] 6.4 Extend `GeneratedDocsView` and the existing tab list with **API Reference**, preserve session reset to Docs, and give the reference pane independent responsive scrolling.
- [x] 6.5 Add assertions that no request proxy route, proxy URL, send/try control, credential form, authentication execution, or operation-server network request exists.
- [x] 6.6 Make the generated-workspace UI tests, docs typecheck, and docs production build pass without regressions to the existing sidebar, download action, Docs view, or Code view.

## 7. Landing and Active Documentation

- [x] 7.1 Replace only the landing hero's `StripedPattern` use with one static `aria-hidden`, `pointer-events-none` CSS radial-gradient layer; remove its now-unused import but retain the shared component if other callers remain.
- [x] 7.2 Update active navigation and current documentation to use Specemit, link `/demos`, describe Docs/Code/API Reference, state the reference is read-only, distinguish upload and demo entry points, and disclose the saved-reference clean break.
- [x] 7.3 Make landing, active-content, accessibility, focus, responsive-overflow, and docs-navigation regression tests pass.

## 8. Full Verification and Evidence

- [x] 8.1 Run `bun test tests/migration tests/contracts tests/integration tests/ui tests/e2e`, the public compatibility suite, and the parity suite; record commands and results in the change evidence.
- [x] 8.2 Run `bun run --filter @specemit/contracts check`, `@specemit/sdk-generator`, `@specemit/ui`, `@specemit/api`, and `@specemit/docs` checks followed by `bun run check`.
- [x] 8.3 Run the automated E2E matrix for both demos, 3.0 JSON upload, 3.1 JSON/YAML equivalence, private reopen, reference fidelity, unknown ID, and guaranteed isolated-storage cleanup.
- [x] 8.4 Start only API port 1111 and docs port 3001 with isolated verification storage, then use a named `agentbrowser` session to verify the approved desktop `1440x1000` and mobile `390x844` upload/demo/reference, accessibility, overflow, console, page-error, and network matrix.
- [x] 8.5 Capture reviewed screenshots and a concise observation index under `plans/evidence/specemit-rebrand-demos-openapi-reference/`, then close the browser session, stop both services, and remove verification-only runtime storage without touching user data.
- [x] 8.6 Run `bun run check:ports` and require ports 1111 and 3001 to be free before handoff.
- [x] 8.7 Refresh the scoped Graphify graph with `/graphify apps --update` and `/graphify packages --update`, then verify important contract/API/docs/generator edges against source.
- [x] 8.8 Review `git status --short` and the complete diff to confirm historical and vendored files, unrelated user changes, opaque generated SDK output, runtime storage, compatibility aliases, URL fetchers, proxy routes, and live request controls are absent.
