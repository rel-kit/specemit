## 1. Establish a Green Baseline

- [x] 1.1 Reproduce and document the three known package failures before editing production code.
- [x] 1.2 Replace the absent opaque missing-path fixture reference with a minimal contract fixture covering only the exercised path-placeholder cases.
- [x] 1.3 Update the two stale docs-preview assertions to the existing `SDK Overview` behavior and confirm no generated output changes.
- [x] 1.4 Run `bun run --filter @swtosdk/sdk-generator check` to zero failures and record the green generator revision used by parity manifests.

## 2. Add Regression and Architecture Safety Nets

- [x] 2.1 Add a parity runner that generates into scoped temporary directories and cleans them on success, failure, or interruption.
- [x] 2.2 Define canonical positive entries for the approved v2, v3, independent-contract, expanded-contract, and docs-upload JSON/YAML fixtures.
- [x] 2.3 Add representative fetch, axios, Angular, Node, XHR, JavaScript, and include-tests configurations without multiplying every fixture across every option.
- [x] 2.4 Record compact sorted path, SHA-256 byte, artifact metadata, file-tree, docs-preview, count, fixture/config identity, and baseline-revision evidence while excluding runtime-specific fields.
- [x] 2.5 Add negative parity coverage for malformed JSON/YAML, unsupported version, unresolved references, empty operations, and oversize metadata, including stable issue contracts and absence of successful output.
- [x] 2.6 Add public compatibility tests for the root, `./node`, `./types/*`, `./fixtures/*`, docs/upload helpers, `defineConfig`, and the Promise-shaped `createClient` result.
- [x] 2.7 Add a TypeScript-compiler-API architecture test for import direction, cycles, global config, forbidden runtime effects, lower-layer runtime execution, vendored imports, and Effect imports in generated artifacts.
- [x] 2.8 Generate the baseline twice, prove identical compact manifests, run the full package check, and stop if the safety-net gate is not green.

## 3. Move Production Source into Domain Boundaries

- [x] 3.1 Move the public and node entrypoints under `src/`, then update package exports and TypeScript production roots without changing external specifiers.
- [x] 3.2 Rename `openApi` to `src/openapi` through an intermediate path and verify Git records the case-only rename on macOS.
- [x] 3.3 Move effect runtime, generator/render, compiler, types, and utilities into their target `src/generator`, `src/types`, and `src/utils` owners without splitting files or changing signatures.
- [x] 3.4 Update internal imports and remove or correct package documentation that still names the old owners.
- [x] 3.5 Run public-export tests, package check, and exact parity; resolve any path, byte, or API difference before continuing.

## 4. Remove Process-Global Configuration

- [x] 4.1 Enumerate every production `getConfig` and `setConfig` caller and group callers by parser, compiler, docs, SDK-renderer, template, and output responsibility.
- [x] 4.2 Make normalized generator configuration immutable and define narrow immutable option records for parsing, naming/compiler, docs, and SDK rendering.
- [x] 4.3 Pass configuration or narrow options explicitly through one caller group at a time, running targeted tests and exact parity after each group.
- [x] 4.4 Add a concurrency-isolation regression that runs two distinct configurations at test concurrency `2` and proves their clients, naming, templates, and output paths do not leak.
- [x] 4.5 Keep production concurrency and ordering at `1`, delete the singleton after a zero-caller search, and make the architecture test reject its return.
- [x] 4.6 Run the package and parity gates for sequential and concurrent cases before continuing.

## 5. Separate Pure Planning from Runtime Effects

- [x] 5.1 Refactor compiler and renderers to return deterministic source text or immutable artifact manifests without writing files.
- [x] 5.2 Add pure artifact-planning tests that use parsed values, templates, and normalized options without real filesystem or subprocess access.
- [x] 5.3 Centralize directory creation, cleanup, dry-run behavior, and writes in an artifact writer backed by Effect filesystem/path capabilities.
- [x] 5.4 Move OpenAPI file/URL loading and dereferencing into the input boundary backed by substitutable runtime capabilities.
- [x] 5.5 Move formatter and linter execution into a scoped Effect child-process boundary and cover success, exit failure, timeout, and interruption cleanup.
- [x] 5.6 Add `@effect/platform-bun@4.0.0-beta.70` at the live runtime edge and compose `FileSystem`, `Path`, and `ChildProcessSpawner` in the generator Layer graph.
- [x] 5.7 Remove direct runtime filesystem/process imports from domain modules and remove `cross-spawn` after its last reference is gone.
- [x] 5.8 Verify dry-run, write-failure, process-failure, resource-cleanup, architecture, package, and exact-parity gates.

## 6. Standardize Errors, Layers, Logs, and Spans

- [x] 6.1 Define the stage-oriented expected-error taxonomy for configuration, input, parse, blocking issues, templates, planning, writing, and output processing.
- [x] 6.2 Preserve structured platform causes/reasons, replace message-regex and long `instanceof` dispatch with exhaustive tag/reason matching, and keep programmer invariants as defects.
- [x] 6.3 Map expected failures to the existing `GenerationIssuesError`, issue codes, severity, and source locations only at the public Promise boundary.
- [x] 6.4 Give effectful service methods stable identities and named `Effect.fn` boundaries, expose dependency-free Layers where needed, and keep `Effect.runPromise` only at the public runtime boundary.
- [x] 6.5 Replace generator-owned `console.*` calls with structured Effect log levels and prohibit sensitive contracts, bodies, headers, secrets, environment values, and generated source in log fields.
- [x] 6.6 Add the `sdk.generator.run` span hierarchy and safe stage annotations for client, input identity, output language/path, dry-run, artifact/issue counts, and operation IDs.
- [x] 6.7 Add controlled Logger/Tracer/Clock/capability Layer tests for success, every expected failure class, safe annotations, and interruptible-boundary timeouts without requiring an external collector.
- [x] 6.8 Confirm no retry or cache was added for deterministic local work, then run typed-error, observability, architecture, package, and exact-parity gates.

## 7. Split Oversized Domains and Clean Ownership

- [x] 7.1 Split docs generation along fixture-backed seams for overview/reference content, examples, preview navigation/pages, and artifact assembly without changing ordering or bytes.
- [x] 7.2 Split SDK generation by client/core, services/resources, models/types/schemas, tests/package/index, and output-validation/language-conversion artifact families.
- [x] 7.3 Keep the compiler as one pure internal facade unless existing tests demonstrate a smaller useful seam, and verify it owns no filesystem, logging, or subprocess effects.
- [x] 7.4 Move OpenAPI and generator-specific utilities beside their callers; retain only reused cross-domain pure leaves in `src/utils`.
- [x] 7.5 Re-check all references and coverage for the package-local `sdk-generate-utils` copy, then remove it while keeping `apps/api/src/sdk-generate-utils.ts` as route owner.
- [x] 7.6 Run architecture checks, Knip, the package check, and exact parity after each split/ownership group.

## 8. Verify Consumers and Refresh Architecture Records

- [x] 8.1 Verify `apps/api`, `apps/docs`, integration suites, and the relevant Spec Kit SDK suites continue importing the same package specifiers and observing the same contracts.
- [x] 8.2 Compare `apps/api/src/sdk-generator-runtime.d.ts` with real package resolution, then update it or remove it only when typechecking proves the chosen action safe.
- [x] 8.3 Update the generator `README.md`, `ARCHITECTURE.md`, migration map, and fixture inventory to match the final source ownership and parity process.
- [x] 8.4 Run `graphify packages --update` and, if application consumers changed, `graphify apps --update`; query the generator flow and verify important extracted or inferred edges against source.
- [x] 8.5 Run `bun run konsistent`, consumer checks, workspace checks, and exact parity, resolving structural drift before final verification.

## 9. Complete End-to-End Verification and Cleanup

- [x] 9.1 Run generator typecheck, targeted package/parity tests, full package check, Knip, Konsistent, relevant integration suites, API/docs checks, and the workspace check.
- [x] 9.2 Regenerate every parity entry into scoped temporary output, compare exact paths/bytes/metadata, typecheck representative TypeScript, smoke representative JavaScript in Bun, and scan all generated artifacts for Effect imports.
- [x] 9.3 Start the API and docs services with recorded process handles, use the named agent-browser session, and verify every positive upload plus the detailed docs/file-tree/code/rendered-content workflow at desktop and mobile sizes.
- [x] 9.4 Verify JSON/YAML replacement equivalence in the same browser session, then verify every negative fixture shows the correct accessible error state with no stale success result.
- [x] 9.5 Capture required snapshots/screenshots, browser errors, and console output; save a compact evidence index under `plans/evidence/sdk-generator-effect-domain-refactor/`.
- [x] 9.6 Close the browser session, stop the exact services started, remove scoped temporary outputs, and require `bun run check:ports` to show ports `1111` and `3001` free.
- [x] 9.7 Review `git status --short` and ignored generated paths to ensure no opaque generated tree, vendored edit, or unrelated change is included.
- [x] 9.8 Audit every capability requirement and Definition of Done item, recording the command/evidence for each before marking the change implementation complete.
