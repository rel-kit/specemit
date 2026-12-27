# SDK generator dependency review and implementation verification

The generator now has seven private capability workspaces, the existing templates workspace, and the compatible `@specemit/sdk-generator` facade. Effect, `@effect/platform-bun` and `@effect/vitest` are pinned to **4.0.1**; Effect suites use **Vitest 5.0.3**. c12 remains the configuration loader.

An isolated production installation contains **78 dependency instances for core versus 443 for the complete facade**, an **82% reduction**. This measures installed package instances with Bun's isolated linker, not bundle bytes, unique dependency names, or elimination of dependencies from the complete product. Consumers obtain the reduction by choosing core instead of the facade.

## Ownership and removal recommendations

| Dependency                                                                                | Implementation usage and owner                                                                                        | Recommendation                                                                                                                                                                             |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `effect`, `@effect/platform-bun`                                                          | Services, scoped execution, filesystem/process capabilities, concurrency, state, caches, logging and executable exits | Keep as the execution architecture. Platform imports stay at their owning adapters; generated SDKs do not import Effect.                                                                   |
| `c12`                                                                                     | Configuration discovery, executable/async exports, inheritance and environment selection in config                    | Keep. ConfigurationService delegates to it and preserves the existing outer merge rules. Replacing it would require reproducing behavior that existing consumers use.                      |
| `handlebars`                                                                              | SDK templates and MCP project templates                                                                               | Keep. Registrations use isolated instances, and core lazily caches immutable template sources. Replacing it would change the rendering contract and require a separate template migration. |
| `camelcase`                                                                               | Public identifier and template naming in shared, core and templates                                                   | Keep. A replacement would need exact naming parity for Unicode, separators and collisions. Its cost does not justify that compatibility risk here.                                         |
| `@apidevtools/json-schema-ref-parser`                                                     | OpenAPI reference bundling/loading in core                                                                            | Keep. Reference semantics and remote/local loading are substantial functionality; synchronous or uncancellable work remains inside the process boundary.                                   |
| `typescript`                                                                              | Compiler AST transformations and generated-project checks in core                                                     | Keep. It supplies compiler semantics rather than a small utility that Effect replaces.                                                                                                     |
| `yaml`                                                                                    | JSON/YAML specification ingestion and Postman conversion                                                              | Keep in importing adapters. Supporting YAML correctly requires a standards parser. Core accepts parsed objects or delegates source-file JSON/YAML loading to ref-parser.                   |
| `openapi-sampler`                                                                         | Schema-derived example/documentation values in shared                                                                 | Keep. Sampling must retain schema semantics and existing documentation bytes.                                                                                                              |
| `zod`                                                                                     | Existing public contracts and emitted validators                                                                      | Keep **4.4.3**. Effect Schema owns internal decoded models and schema-backed failures, while public and generated Zod contracts remain compatible.                                         |
| `@scalar/openapi-upgrader`, `@scalar/openapi-validator`                                   | OpenAPI upgrade/validation in specification                                                                           | Keep in specification. Independently installed core does not require them. Removing them would require owning the same standards coverage and diagnostics.                                 |
| `@scalar/postman-to-openapi`, `openapi-to-postmanv2`                                      | Bidirectional collection conversion in Postman                                                                        | Keep in Postman. This adapter owns conversion behavior, option normalization and synchronous converter isolation.                                                                          |
| `jsonc-parser`                                                                            | Postman source parsing and diagnostics                                                                                | Keep in Postman while JSONC inputs are supported; replacing it with JSON.parse would drop accepted syntax and source diagnostics.                                                          |
| `ajv`, `ajv-draft-04`, `ajv-formats`                                                      | Postman collection validation against the vendored schema contract                                                    | Keep together in Postman. Effect Schema does not automatically replace Draft-04 JSON Schema evaluation and format behavior.                                                                |
| `@scalar/api-reference`                                                                   | Offline browser bundle and licenses in Scalar                                                                         | Keep only in Scalar. It supplies the actual viewer; core consumers avoid that dependency graph.                                                                                            |
| `@modelcontextprotocol/server`, `@modelcontextprotocol/hono`, `hono`, `@hono/node-server` | MCP runtime, generated server imports and isolated generated-project verification                                     | Keep as MCP production dependencies. Shared/browser contracts contain only extracted definitions and schemas.                                                                              |
| `prettier`                                                                                | MCP generation formats runtime-produced project source                                                                | Declare as MCP production dependency. Its previous development-only placement depended on hoisting.                                                                                        |
| `@modelcontextprotocol/client`                                                            | Protocol verification scripts/tests                                                                                   | Move to development dependencies in the facade and importing root verification tools.                                                                                                      |
| `valibot`, `@valibot/to-json-schema`                                                      | Test imports and optional emitted validator capability                                                                | Move actual first-party imports to facade development dependencies. Preserve the emitter and declare these dependencies when their imports are emitted.                                    |
| `@effect/vitest`, `vitest`, `js-yaml` and test fixture imports                            | Effect/legacy tests and fixture parsing                                                                               | Declare as development dependencies in each importing owner. They are excluded from isolated production measurements.                                                                      |

Optional generated tests declare `bun-types` and Angular's JIT `@angular/compiler` as development dependencies. Production SDK dependencies exclude the compiler. The generated-test verifier supplies Bun types in its TypeScript configuration and independently runs all ten test suites.

The useful dependency reduction comes from separating optional capabilities and correcting ownership. Reimplementing standards parsers, conversion engines, compiler APIs or the offline viewer would transfer their maintenance burden into this repository and undermine the approved parity contract.

## Architecture and lifecycle

```mermaid
flowchart TD
  facade[Compatibility facade] --> core[Core]
  facade --> spec[Specification]
  facade --> postman[Postman]
  facade --> mcp[MCP]
  facade --> scalar[Scalar]
  core --> config[Configuration / c12]
  core --> templates[Existing templates]
  postman --> spec
  mcp --> core
  core --> shared[Shared contracts and runtime ports]
  config --> shared
  spec --> shared
  postman --> shared
  mcp --> shared
  scalar --> shared
```

Scalar requires the shared verification port; the facade supplies core's implementation. Browser entrypoints do not reach MCP server, filesystem or process implementations. Existing public exports and Promise workflows delegate to their owners, alongside native Effects and composable Layers.

Configuration stays fresh. Layer-owned bounded caches retain successful immutable templates and bundles, expire failures immediately, and include source/version identity. A shared semaphore bounds generation across concurrent callers of the same Layer. Ref, SynchronizedRef and SubscriptionRef own run state and atomic progress transitions. Scoped fibers supervise progress persistence; the initial snapshot is published before the writer starts. Clock readings separate monotonic durations from persisted wall timestamps.

Scope and platform process adapters own subprocess groups, temporary directories, readers and server handlers. Streams drain process output; Effect deadlines and scheduling replace lifecycle timers. Worker envelopes, progress coalescing, phase budgets and output limits remain compatible. Fixed executables use BunRuntime.runMain; framework and Promise boundaries return outcomes after scoped cleanup. Long synchronous conversions remain in the existing worker subprocess boundary.

Data.TaggedError represents internal domain failures without executable schemas. Schema.TaggedError is used for ResourceFailure's decoded/encoded contract. Public Zod schemas and stable error tags remain intact. Cause/Exit preserve the distinction between expected failure, defects and interruption.

The upgraded use-effect skill was reloaded during implementation. Its contract and lifecycle guidance led to explicit mixed-Cause regression coverage: a defect remains a defect even when interruption is also present, typed failures retain their wire shape, and only interruption-only causes become cancellation envelopes. HTTP response acquisition is interruptible while waiting for headers, and tests verify AbortSignal propagation on both deadlines and owner interruption.

One shared progress contract suite runs against both a fresh Ref-backed test filesystem and the real scoped Bun filesystem. It verifies publication before acquisition returns, ordered/coalesced revisions, injected elapsed time and failed atomic rename behavior. Verification-source copying also runs through Effect filesystem traversal, with Ref-owned aggregate measurements and failure counts.

Standalone operations use one shared observer for actual structured sink output, spans, bounded metrics, workload counts and monotonic durations. Redaction excludes contracts, generated bytes, credentials, headers and environment values. Tests cover configured levels, recovery, interruption and fiber-local child level overrides. Facade delegation does not count the service operation twice.

The capability review intentionally did not add Queue/PubSub, RcMap, ScopedCache, request batching or custom Equal/Hash protocols: observed progress already uses SubscriptionRef; immutable values need bounded Cache rather than resource leases; existing requests are not safely mergeable; primitive strings and SHA identities supply the required cache equality. Pure leaf transformations remain direct inside their owning workflows.

Next keeps c12 external to the server bundle, and resolves the fixed worker through its declared package export. Scalar resolves package-owned assets without a bundler directory import. These changes were verified in the actual production server. See the [Next.js external-package documentation](https://nextjs.org/docs/pages/api-reference/config/next-config-js/serverExternalPackages).

## Documentation and compatibility

The declaration audit covers **586 authored TypeScript files and 3,689 declarations**, including hidden/ignored authored sources in the declared scope. It checks attached summaries and callable parameter, return and type-parameter tags. Services and public workflows document laziness, capabilities, ownership and cleanup; checked composition examples include SDK, specification, Postman, MCP generation/execution, Scalar and a substituted verifier Layer. The audit is a structural gate; comment accuracy is also reviewed against implementation and tests.

Meaningful runtime/type companions use `.schemas.ts` and `.types.ts`. Existing files that contain only portable type contracts retain their useful `.ts` paths; compatibility reexports preserve augmentation and type-only imports. Vendor code, dependencies, generated output, binaries and unrelated application code are excluded from first-party documentation edits.

A reviewed before/after manifest comparison preserves all **13 approved entries**, including configuration, fixture identity, issue/result counts, ordered paths and file-tree shape. The original modularization changed only Angular/Axios/Node package metadata. The authorized acceptance repair additionally changes Angular's README, client, root constructor, resource configuration and setup/auth documentation, and Node's client, OpenAPI configuration and request implementation. Optional generated tests receive the required capability and declared development tooling. The fetch/include-tests fixture differs only in package metadata; the other ten entries retain the saved post-refactor bytes. Generated runtime dependencies are derived from actual imports, including type-only imports; Angular/RxJS peers have optional overrides. Both template packs and all nine owning manifests/source trees contribute to the aggregate identity. Persistent cache interfaces and historical artifacts remain unchanged; changed-generator rejection for queued jobs is retained.

## Verification results

| Check                                                           | Result                                                                                                                                                               |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Final `bun install --frozen-lockfile`                           | Passed; 1,802 installs / 1,486 packages checked without changes                                                                                                      |
| Workspace TypeScript checks                                     | **11/11 passed**, including docs and composition examples                                                                                                            |
| Effect suites                                                   | **67 tests / 16 files passed** with deterministic clocks and explicit synchronization                                                                                |
| Effect test-source TypeScript check                             | Passed independently of Vitest transpilation, including live/test progress fixtures and complete v4 Clock/filesystem contracts                                       |
| Complete legacy suite                                           | **337 passed / 0 failed**, across 48 files, including both golden assertions and worker identity                                                                     |
| Additional targeted generator/API/architecture/process checks   | **8 tests / 3 files passed**                                                                                                                                         |
| Original worker/process/architecture checks after skill upgrade | **12 tests / 3 files passed**, including actual worker/process boundaries                                                                                            |
| Fresh source/documentation parity                               | **13/13 entries matched**, with reviewed metadata/transport exceptions; both documentation goldens and JSON/YAML equivalence passed normally                         |
| Isolated production core/facade installations                   | Passed; **78 / 443 dependency instances**, no root hoisting or optional adapter requirement for core                                                                 |
| Generated five-target TypeScript/JavaScript projects            | **10/10 builds and generated test suites passed**, independently installed; compiler-error exemptions removed                                                        |
| Generated Angular/Node through production API                   | POST `/sdk/generate`, response/file assertions, isolated strict compilation, successful requests, JSON/headers, errors and cancellation passed                       |
| Generated MCP                                                   | Isolated install, strict build, stdio, dev/start HTTP, MCP Inspector and Docker stdio/HTTP passed                                                                    |
| Generated Postman                                               | Newman executed **19 generated requests** successfully against the fixture server                                                                                    |
| Offline Scalar                                                  | Isolated Bun server, local bundle/licenses, browser rendering, HTTP restrictions, CSP and sandboxed HTML errors passed                                               |
| Next production build                                           | Passed; 57 static pages generated; nonfatal dynamic-import and file-tracing warnings remain                                                                          |
| Built Next HTTP routes                                          | Specification inspect, OpenAPI-to-Postman, Scalar ZIP and MCP ZIP each returned **200**                                                                              |
| TSDoc audit                                                     | Passed with the scope/counts above                                                                                                                                   |
| OpenSpec / workspace structure                                  | Strict change validation and `bun run konsistent` passed                                                                                                             |
| Diff and cleanup                                                | No whitespace errors; generated changes remain uncommitted; vendor reference remains unchanged after its approved update; owned verification processes are finalized |

Representative repeatable commands:

```sh
bun install --frozen-lockfile
bun run typecheck
bun run check:generator-docs
bun run check:artifact-dependencies
bun run check:modular-generator
bun run konsistent
bun run --cwd packages/sdk-generator test:effect
bun run --cwd packages/sdk-generator test:legacy
bun run --cwd packages/sdk-generator test:generated
bun run test:postman
bun run --cwd apps/docs build
bun packages/sdk-generator/scripts/verify-sdk-transports.ts
openspec validate modularize-sdk-generator-effect-domains --strict
```

## Authorized acceptance repairs on 2026-10-06

The user authorized fixing the original baseline exceptions. Before editing the emitter/templates, focused tests and the running production API reproduced Angular **TS2740 / TS2554** and Node **TS2739 / TS2769**. The API itself returned a valid SDK response; independent strict compilation exposed the downstream defect. The original failures and subsequent assertion-bearing replays are retained in the indexed bug-fix reports.

Angular's generated facade now accepts an application-owned `HttpClient` and converts the existing Observable request into `CancelablePromise`. Cancellation unsubscribes the request; empty completion rejects instead of hanging. Client and resource configuration accept partial updates without requiring a replacement HttpClient. The Angular README uses `inject(HttpClient)` in the consumer's injection context. Its core Observable transport remains compatible.

Node now defaults to the imported node-fetch implementation and uses that implementation's fetch type consistently in OpenAPI and facade configuration. Configured overrides remain supported. Browser fetch continues using `globalThis.fetch`. No unchecked transport casts or relaxed compiler rules were added.

The stale goldens recorded behavior preceding committed operation documentation, example initialization, reference-type and format fixes (`0fca78d70a84`, `ac7ceabc53b`). Reconciliation reviewed all thirteen source entries and both documentation fixtures against the saved pre-refactor manifest. Fixture identities, counts, navigation, issues and output paths remain unchanged; the transport exceptions above are explicit. Golden update mode now requires repeated deterministic output and JSON/YAML equivalence before writing. Normal verification retains exact recorded equality.

The complete legacy suite and all ten generated-client builds pass with **no diagnostic exemptions**. The final legacy run also retained the same generator fingerprint before and after: `795aebbacfd6b4106ccd757fcbabef655e6d396d76f53ced0c726fa87496ee43`. Earlier combined runs encountered worker identity differences while concurrent compiler edits changed the source during execution. A later run overlapped several builds and hit test timeouts; the independent final run passed all 337 cases. Neither worker identity checks nor timeout policies were weakened.

Actual API/runtime proof uses production Next.js, the existing route and generator Layers, independent generated dependency installation, real node-fetch and real Angular HttpClient. Angular's fixture backend substitutes browser networking with a loopback adapter; this proves the facade/HttpClient interaction and cancellation but does not constitute a browser application test. Both clients check response values, JSON bodies/headers, ApiError propagation and cancellation after response acquisition. Angular additionally checks capability reconfiguration, partial resource updates and empty observable completion. Its extracted setup example is typechecked and its optional generated test runs with a real HttpClient. Bun types and test-only Angular JIT compiler imports become generated development dependencies; production SDKs do not require the compiler.

The repair reran workspace typechecks, all legacy/Effect suites, isolated generated-client builds, documentation, formatting, migration/architecture checks, production build and the SDK generation API. MCP's Inspector/Docker runs, Newman and Scalar's browser/security checks in the table are retained successful evidence from the original modularization verification, rather than newly repeated repair runs; the current shared compiler is covered by independent generated-project builds, worker/protocol tests and source parity.

The final complete Effect run took **16.89 seconds** and the unchanged-source legacy run took **99.42 seconds**. The original modularization's recorded baseline-to-verification window was **4 hours, 0 minutes, 3 seconds** on 2026-10-05; it excludes this separately authorized repair.

Indexed repair records retain failed-before and passed-after assertions, runtime wiring, complete check outputs and limitations:

- [Angular transport](../../../bug-fix-reports/issues/bf-e8fca1d8b3c81c675dfc3a59/report.md).
- [Node transport](../../../bug-fix-reports/issues/bf-a7903a11bae91f7bc999ee15/report.md).
- [Golden reconciliation and per-entry review](../../../bug-fix-reports/issues/bf-a011c44dd86b6d29975daec0/report.md).
- [Angular initialization examples and optional tests](../../../bug-fix-reports/issues/bf-96d63719c46630119f44be30/report.md).

## Subtree and worktree preservation

- Prefix: `repos/effect-smol`; upstream: `https://github.com/Effect-TS/effect.git`; tag: `effect@4.0.1`.
- Resolved upstream commit: `460272d30457f4697d8b8c52cad41caccbcace08`; vendored package version: **4.0.1**.
- Squash commit: `8af5a97c409cd20aca887af3086fcf0fa7433039`.
- Merge commit: `fc67e0bfc2bb60f27bf6ad4c61e4557ed3e784d2`.
- Temporary named stash: `sdk-generator-effect-v4-subtree`, object `171bbe0dc99c373d46a96cea897b3d1927c06a03`. `stash apply --index` restored the temporarily preserved artifacts successfully; the stash remains available.

These details describe the original approved subtree update. During the repair the user separately replaced the historical prefix with `repos/effect/`, then removed `repos/effect-smol` and updated AGENTS.md. Current reference metadata resolves to upstream `fb757e3eaef9ddfb9f63e5db788d12af8209be91`, squash `f4f0480bce1fd079aaa0845513fa1793cb6a92c9`, merge `88676848b25`, with cleanup commit `7236b8e24f9`; vendored package version remains **4.0.1**. The repair uses that current read-only reference and did not alter vendor content.

The repair created no commits. Generator, application adapter, lockfile and OpenSpec changes remain uncommitted. No publishing, deployment or package-publicity change was performed. Owned test servers, subprocesses, browser session and Docker fixtures were closed after their respective verification runs; unrelated local services were preserved.
