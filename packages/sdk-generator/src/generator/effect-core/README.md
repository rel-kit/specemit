# SDK Generator Effect Runtime

This directory contains the internal Effect runtime for `@specemit/sdk-generator`.
It is intentionally not part of generated SDK output. Generated SDK packages
must continue to use the existing OOP/class clients and fetch/axios/angular/xhr
templates without importing Effect.

## Public Boundary

The package public API remains in `packages/sdk-generator/src/index.ts`:

- `createClient(userConfig): Promise<Client[]>`
- `defineConfig(config): UserConfig`

`src/index.ts` resolves user config into normalized `Config` values, then runs
`createClientProgram(configs)` through `GeneratorLive` at the public Promise boundary.

## Runtime Flow

```mermaid
flowchart TD
  A["index.ts createClient"] --> B["initConfigs"]
  B --> C["GeneratorRuntime.createClientProgram"]
  C --> D["GeneratorService.generateMany"]
  D --> E["OpenApiInputService.resolve"]
  E --> F["ClientParserService.parseClient"]
  F --> G["GenerationIssueService.failOnBlockingIssues"]
  G --> H["TemplatePackService.register"]
  H --> I["ArtifactService.generate"]
  I --> J["ArtifactWriterService.write"]
  J --> K["OutputProcessorService.process"]
```

`GeneratorService.generateMany` uses bounded concurrency from
`GeneratorPolicies.runConcurrency`. The default is `1`, which preserves the
current sequential behavior and result order.

## Files

| File | Responsibility |
|------|----------------|
| `GeneratorRuntime.ts` | Builds the live Layer graph and exposes the Effect program consumed by `src/index.ts`. |
| `GeneratorService.ts` | Orchestrates one config run and multi-config runs. |
| `GeneratorPolicies.ts` | Defines runtime defaults for interruptible I/O/subprocess timeouts and concurrency. |
| `GeneratorTracing.ts` | Owns span names and logging helpers used across the runtime. |
| `GeneratorErrors.ts` | Defines tagged generator failures and maps them to `GenerationIssuesError`. |
| `OpenApiInputService.ts` | Loads OpenAPI input through substitutable filesystem/path capabilities. |
| `ClientParserService.ts` | Parses OpenAPI documents and attaches generation options/issues. |
| `GenerationIssueService.ts` | Fails on blocking issues and removes invalid output when needed. |
| `TemplatePackService.ts` | Registers the TypeScript template pack. |
| `ArtifactService.ts` | Plans generated artifacts and classifies artifact-planning failures. |
| `ArtifactWriterService.ts` | Owns cleanup, dry-run behavior, directory creation, and writes through runtime capabilities. |
| `OutputProcessorService.ts` | Runs configured formatter and linter commands with timeout protection. |

## Error Model

All internal runtime failures use tagged errors from `GeneratorErrors.ts`.
The public package still exposes the existing failure shape by converting those
errors to `GenerationIssuesError`.

| Tagged error | Issue code |
|--------------|------------|
| `ConfigError` | `sdk-config-failed` |
| `OpenApiInputError` | `sdk-openapi-input-failed` |
| `ParseError` | `sdk-parse-failed` |
| `GenerationIssueFailure` | `sdk-generation-issues` |
| `TemplateRegistrationError` | `sdk-template-registration-failed` |
| `ArtifactGenerationError` | `sdk-artifact-generation-failed` |
| `ArtifactWriteError` | `sdk-artifact-write-failed` |
| `OutputProcessorError` | `sdk-output-processor-failed` |
| `UnexpectedGeneratorError` | `sdk-generation-failed` |

## Adding a Stage

1. Add a focused service file in `src/generator/effect-core/`.
2. Model failures with a tagged error in `GeneratorErrors.ts`.
3. Add a timeout or concurrency policy in `GeneratorPolicies.ts` when the stage
   performs I/O, external process work, or expensive CPU work.
4. Wrap the stage with a span from `GeneratorTracing.ts`.
5. Add the service layer to `GeneratorRuntime.ts`.
6. Add an `@effect/vitest` test. Use `it.effect(...)` for tests returning
   Effect programs and plain async `it(...)` for Promise-returning public APIs.
7. Confirm generated SDK output does not import Effect.

## Testing

Prefer targeted checks while changing this directory:

```sh
bun test packages/sdk-generator/src/generator/effect-core/__tests__/generator-errors.spec.ts
bun test packages/sdk-generator/src/generator/effect-core/__tests__/template-pack-service.spec.ts
bun test packages/sdk-generator/src/generator/effect-core/__tests__/generator-service.spec.ts
bun test packages/sdk-generator/index.spec.ts
bun run --filter @specemit/sdk-generator typecheck
```

Effect runtime tests should import from `@effect/vitest`. Avoid wrapping
Promise-returning public APIs in `it.effect(...)`; use async `it(...)` for those
tests so Bun and Vitest complete the test lifecycle correctly.

## Contributor Rules

- Do not import Effect from generated templates or generated SDK output.
- Keep service files small and focused.
- Preserve `createClient(userConfig): Promise<Client[]>`.
- Preserve generated artifact paths unless a fixture-backed test intentionally
  changes the SDK output contract.
