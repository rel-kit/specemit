Implementation and the authorized acceptance repairs are complete. The full legacy and Effect suites, all ten isolated generated-client builds, workspace typechecks and production API checks pass. See [verification.md](verification.md) for evidence and dependency recommendations.

Final review also repaired Angular initialization examples and optional generated tests. Their focused regressions, extracted setup example, production API replay and all ten generated test suites pass.

The user authorized repairing these remaining defects on 2026-10-06. Generated source may change specifically to supply Angular's HttpClient, preserve the facade's Promise/cancellation contract over its Observable transport, and consistently select node-fetch with matching configuration types. Reviewed golden updates may record existing fixture-backed behavior and these fixes; unrelated source parity remains required.

## 1. Proposal and baseline

- [x] 1.1 Deliver proposal, design, specification deltas, and task checklist; verify strict OpenSpec validation and apply-ready status.
- [x] 1.2 Inventory and read every scoped authored file through EOF; verify scoped coverage before implementation edits.
- [x] 1.3 Restore frozen-lock dependencies and record baseline parity, generator tests, and typechecks; distinguish installation/pre-existing failures.

## 2. Stable Effect source and runtime

- [x] 2.1 Update the existing subtree from canonical Effect at effect@4.0.1, preserving dirty state; verify subtree commits, package version, and restored status.
- [x] 2.2 Upgrade Effect ecosystem and Vitest together, migrate selected APIs/imports using version-matched source/tests; verify installation and affected typechecks.

## 3. Workspace boundaries

- [x] 3.1 Extract shared portable models/contracts, runtime ports, common identities and Node helpers; verify browser imports and absence of server leakage.
- [x] 3.2 Extract configuration with c12 and compatible normalization/merge behavior; verify file discovery, inheritance, callbacks, arrays, precedence, async exports, and error fixtures.
- [x] 3.3 Extract core parser/compiler/rendering/docs/output capabilities and retain templates; verify five-target source parity and existing public exports.
- [x] 3.4 Extract specification and Postman with facade-owned ingestion routing; verify accepted/rejected OpenAPI and Postman round-trip fixtures without cycles.
- [x] 3.5 Extract MCP and Scalar with correctly injected verification capabilities; verify generated projects and offline Scalar assets/licenses.
- [x] 3.6 Complete facade compatibility exports and per-workspace dependency declarations; verify architecture, workspace checks, and isolated core production installation.

## 4. Effect domain execution

- [x] 4.1 Implement cohesive services/live-test Layers and named observable operations; verify substitutable contracts and controlled external effects.
- [x] 4.2 Adopt internal Effect schemas and appropriate Data.TaggedError/Schema.TaggedError failures; verify public tags, schema round trips, typed recovery, defects and interruption.
- [x] 4.3 Scope runtime/process/temp resource ownership and background fibers; verify finalization on success/failure/interruption, real process-tree termination, and deadlines.
- [x] 4.4 Move progress/state coordination to owning Ref/SynchronizedRef/SubscriptionRef capabilities; verify atomic state, phase retention, concurrency/order and progress coalescing.
- [x] 4.5 Add bounded successful input caches and isolate Handlebars helpers/partials per run; verify concurrent misses, failure recovery, run isolation and byte parity.
- [x] 4.6 Implement standalone operation logs/spans/metrics with monotonic durations and safe context; verify real sinks, levels, redaction, recovery, interruption and child level isolation.
- [x] 4.7 Move executable workers/scripts to Effect-owned exits and affected application adapters to explicit runtime boundaries; verify existing worker envelopes/exit codes and Next.js response contracts.

## 5. Documentation, types and tests

- [x] 5.1 Document every scoped TypeScript function/class/method/service/layer/schema/error/type and meaningful configuration property/constant; verify declaration coverage and attached comments.
- [x] 5.2 Organize useful type/schema companions and check public composition examples; verify type-only exports, no cycles and example typechecks.
- [x] 5.3 Migrate refactored effectful suites to owning root tests/domain with deterministic Effect tests; verify TestClock/Deferred synchronization and live/test parity.

## 6. Metadata and acceptance

- [x] 6.1 Derive generated runtime/type dependencies and framework peers with optional overrides; verify independently installed generated client projects and reconcile the original Angular/Node baseline failures through section 7.
- [x] 6.2 Include every owner/template/dependency in aggregate identity while preserving cache interfaces; verify deterministic fingerprints, changed-generator rejection and manifest compatibility.
- [x] 6.3 Run affected legacy/Effect suites, workspace typechecks, strict OpenSpec validation, konsistent and generated-project checks; verify approved parity differences and reconcile the original golden failures through section 7.
- [x] 6.4 Verify affected Next.js API boundaries and isolated core dependency reduction; report actual measurements, baseline failures, subtree commits, documentation coverage and free verification ports.

## 7. Authorized acceptance repairs

- [x] 7.1 Reproduce Angular and Node compilation failures through the running SDK generation API and focused regressions; repair transport ownership/types and verify strict isolated builds, successful requests, error propagation and cancellation.
- [x] 7.2 Review both golden differences against fixtures and existing feature contracts, reconcile recorded baselines without weakening semantic or determinism assertions, and verify both golden tests normally.
- [x] 7.3 Remove compiler-error exemptions; verify all ten generated projects, affected legacy/Effect suites, workspace typechecks, documentation coverage, OpenSpec, konsistent and the updated production API; record proof and finalize owned processes.
- [x] 7.4 Supply HttpClient in every Angular setup example and optional generated test; declare generated test development dependencies, then verify extracted documentation examples, all ten generated test suites, golden invariants and full acceptance without concurrent build load.
