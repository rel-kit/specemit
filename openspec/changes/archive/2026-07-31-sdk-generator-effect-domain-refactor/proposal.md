## Why

The SDK generator currently mixes process-global configuration, direct filesystem and subprocess access, and domain logic across technical directories, making concurrent runs unsafe and architectural changes hard to verify. Refactoring now, behind byte-for-byte fixture parity, removes those root risks while preserving the existing package API and generated SDK output.

## What Changes

- Move active generator source under domain-owned `src/openapi`, `src/generator`, `src/types`, and pure `src/utils` boundaries.
- Replace mutable process-global configuration with immutable run values and prove independent configurations cannot leak into one another.
- Make Effect services and Layers own configuration loading, filesystem/path access, child processes, lifecycle, orchestration, expected failures, structured logs, spans, and runtime policies.
- Separate deterministic artifact planning and rendering from artifact writing and other runtime effects.
- Add regression-first fixture parity, public-export compatibility, architecture-boundary, typed-error, observability, and consumer verification gates.
- Preserve `createClient(userConfig): Promise<Client[]>`, existing exports and helpers, generated paths and bytes, generated runtime targets, and framework-neutral generated SDKs.
- Add `@effect/platform-bun` at the runtime edge and remove `cross-spawn` after its final caller is migrated.
- Remove the stale package-local API route-helper copy after its ownership and references are verified.
- Refresh generator documentation and scoped Graphify records after the source move.

## Capabilities

### New Capabilities

- `sdk-generator-effect-runtime`: Defines the generator's domain boundaries, isolated run configuration, Effect-owned runtime services, error and telemetry behavior, exact output compatibility, and verification requirements.

### Modified Capabilities

None.

## Impact

The change affects `packages/sdk-generator`, its tests and fixtures, package consumers in `apps/api` and `apps/docs`, integration and Spec Kit suites, package dependencies, architecture documentation, and scoped Graphify outputs. Public package specifiers, Promise APIs, OpenAPI semantics, generated SDK APIs, file layout, and generated content are compatibility constraints rather than migration targets.
