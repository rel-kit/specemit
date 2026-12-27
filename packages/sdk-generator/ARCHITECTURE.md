# SDK Generator Architecture

This document maps `packages/sdk-generator` at module and method level. It is
source-backed by a local `ts-morph` pass over
`packages/sdk-generator/tsconfig.json` for import
  edges, exported declarations, call edges, and cycle checks.

No runtime behavior is described from generated output.

## Tooling Choice

For this package, use two levels of tooling:

| Need | Best fit | Why |
| --- | --- | --- |
| Module dependency graph and CI rules | `test/architecture/architecture.spec.ts` | Uses the installed TypeScript compiler API; no extra dependency is needed. |
| Method/function dependency map | [`ts-morph`](https://ts-morph.com/navigation/finding-references) | Uses TypeScript AST/language-service style references, so it can resolve declarations and call sites. |

This repo already has `ts-morph` available through workspace dependencies.

## High-Level Flow

```mermaid
flowchart TD
  User["createClient(userConfig)"] --> Init["initConfigs(userConfig)"]
  Init --> Program["createClientProgram(configs)"]
  Program --> Service["GeneratorService.generateMany"]
  Service --> One["GeneratorService.generateOne"]
  One --> Input["OpenApiInputService.resolve"]
  One --> Parser["ClientParserService.parseClient"]
  One --> Issues["GenerationIssueService.failOnBlockingIssues"]
  One --> Templates["TemplatePackService.register"]
  One --> Artifacts["ArtifactService.generate"]
  Artifacts --> Output["generateOutput(openApi, client, templates)"]
  Output --> Manifest["Generated artifact manifest + file tree"]
  One --> Writer["ArtifactWriterService.write"]
  One --> Processors["OutputProcessorService.process"]
```

Main boundary:

- Public API normalizes user config, then runs the Effect program at the Promise boundary.
- Effect runtime controls stages, policies, errors, spans, runtime capabilities, and concurrency.
- Pure generator functions own parsing/rendering details and return manifests/text.
- Generated SDK output does not import Effect.

## Package Areas

```mermaid
flowchart LR
  Entry["src/index.ts / src/node/index.ts"] --> Effect["src/generator/effect-core"]
  Entry --> Types["src/types"]
  Entry --> Generate["src/generator/generate"]
  Entry --> Utils["src/utils/core"]

  Effect --> Utils
  Effect --> Types
  Effect --> OpenApi["src/openapi"]
  Effect --> Generate
  Effect --> Templates["@specemit/sdk-generator-templates"]

  Generate --> Compiler["src/generator/compiler"]
  Generate --> OpenApi
  Generate --> Utils
  Generate --> Types

  OpenApi --> Utils
  OpenApi --> Types
  Compiler --> Utils
  Utils --> OpenApi
  Utils --> Types
```

Import edge counts from the AST pass:

| Direction | Count |
| --- | ---: |
| `generate -> utils` | 37 |
| `openapi -> types` | 29 |
| `generate -> types` | 23 |
| `generate -> openapi` | 21 |
| `openapi -> utils` | 19 |
| `effect-core -> types` | 15 |
| `generate -> compiler` | 8 |
| `utils -> openapi` | 8 |
| `utils -> types` | 7 |
| `effect-core -> utils` | 5 |

Value-import cycle check: `0` cycles. Counting type-only imports creates cycles
around `src/types/client.ts`, `src/openapi/index.ts`, and parser interfaces, but those
are type graph cycles, not runtime cycles.

## Part Responsibilities

| Area | Responsibility | Primary dependents |
| --- | --- | --- |
| `src/index.ts` | Public API, config loading/defaults, `createClient`, `defineConfig`, `Effect.runPromise` boundary | Consumers, `src/node/index.ts` |
| `src/node/index.ts` | Node export surface | External Node consumers |
| `src/generator/effect-core/` | Stage orchestration, Effect services, policies, typed error mapping, telemetry, runtime capabilities | `src/index.ts` |
| `src/openapi/` | OpenAPI v2/v3 parsing into internal `Client` model | `ClientParserService`, generation docs/preview helpers |
| `src/generator/generate/` | Builds SDK source, docs, package metadata, tests, output language artifacts, and immutable manifests | `ArtifactService`, public preview exports |
| `src/generator/compiler/` | TypeScript AST factory/facade and `TypeScriptFile` buffer | `src/generator/generate/*` |
| `src/utils/core/` | Cross-domain pure helpers for names, schema/type transforms, sorting, escaping, and metadata | `src/generator/generate/*`, `src/openapi/*`, `src/generator/effect-core/*` |
| `src/types/` | Public/internal data contracts for config, client, artifacts, issues, plugins | Most areas |
| `apps/docs/server/api/sdk-generate-utils.ts` | API route request normalization and output path safety | Next SDK generation route |
| `fixtures/` | OpenAPI contracts used by tests and demos | Tests and docs upload flow |

## Runtime Method Map

### Public Entry

| Method | Depends on | Result |
| --- | --- | --- |
| `createClient(userConfig)` | `initConfigs`, `createClientProgram`, `GeneratorLive`, `toGenerationIssuesError`, `Effect.runPromise` | Returns generated `Client[]` promise. |
| `defineConfig(config)` | none | Type helper, returns unchanged config. |
| `initConfigs(userConfig)` | `loadConfig`, `getOutput`, `getPackageMetadata`, `getGenerationOptions`, `getPlugins`, `getSchemas`, `getServices`, `getTypes`, `getClient`, `freezeConfig`, `isStandaloneClient` | Produces immutable normalized `Config[]`. |
| `getClient` | `isSupportedClient` | Normalizes `client` option, rejects unsupported client names. |
| `getGenerationOptions` | `createUnsupportedOutputLanguageIssue` | Normalizes output language and include-tests settings. |

### Effect Runtime

| Method/service | Depends on | Result |
| --- | --- | --- |
| `createClientProgram(configs)` | `GeneratorService.generateMany` | Runs full generator service. |
| `GeneratorService.generateMany` | `Effect.forEach`, `generateOne`, `GeneratorPolicies.runConcurrency` | Runs one or more configs with bounded concurrency. |
| `GeneratorService.generateOne` | `OpenApiInputService.resolve`, `ClientParserService.parseClient`, `GenerationIssueService.failOnBlockingIssues`, `TemplatePackService.register`, `ArtifactService.generate`, `ArtifactWriterService.write`, `OutputProcessorService.process` | One complete SDK generation run. |
| `OpenApiInputService.resolve` | Effect `FileSystem`/`Path`, `$RefParser.bundle` | Resolves path/string input or passes object input through. |
| `ClientParserService.parseClient` | `openapi.parse`, `postProcessClient` | Produces internal `Client` model and attaches generation issues. |
| `GenerationIssueService.failOnBlockingIssues` | issue helpers | Stops output when blocking issues exist. |
| `TemplatePackService.register` | `typescriptTemplatePack.register` | Returns frozen `Templates`. |
| `ArtifactService.generate` | runtime source reads, `generateOutput` | Creates immutable artifact manifest or typed generation error. |
| `ArtifactWriterService.write` | Effect `FileSystem`/`Path` | Owns cleanup, directory creation, dry-run behavior, and writes. |
| `OutputProcessorService.process` | `runProcessor`, formatter/linters maps, Effect `ChildProcessSpawner` | Runs configured formatter/linter after write. |

### Artifact Generation

| Method | Depends on | Result |
| --- | --- | --- |
| `generateOutput` | `blockOutputOnIssues`, `createSdkArtifactFamilies`, `validateExport`, `createOutputLanguageArtifacts`, `buildArtifactManifest`, `getPackageJsonIssues` | Returns immutable generated SDK manifest and file-tree metadata. |
| `blockOutputOnIssues` | `hasBlockingIssues`, `GenerationIssuesError` | Throws before writing when blocking issues exist. |
| `treeTypeImports` | `includedOperations`, `setUniqueTypeName`, `operationTypeMeta`, `operationDataTypeName`, `getOperationNamespaceName`, `getOperationResourceName`, `toSdkFileSegment`, `collectSharedTypeImports`, `compiler.import.named` | Creates imports for generated `types/tree.ts`. |

### SDK Source Generators

| File | Key methods | Dependencies |
| --- | --- | --- |
| `src/generator/generate/types.ts` | `generateTypes`, `generateType`, `createTypeScriptFileContent`, `collectSharedTypeImports` | OpenAPI models/responses, compiler typedefs, unique name utilities. |
| `src/generator/generate/services.ts` | `generateServices`, `operationTypeMeta`, `operationDataTypeName`, `operationResponseTypeName`, `operationErrorTypeName` | OpenAPI operations, config, compiler functions/classes, response transformers. |
| `src/generator/generate/oop.ts` | `createOopSdkArtifacts` | Resource/class utilities, services/types/client/core artifacts. |
| `src/generator/generate/class.ts` | `generateClientClass`, `createClientClassArtifact` | Config, HTTP request name, sort utilities. |
| `src/generator/generate/client.ts` | `generateClient`, `createInlineClientArtifacts` | Config, standalone-client setting, output dir helper. |
| `src/generator/generate/core.ts` | `generateCore`, `createCoreArtifacts` | Config, templates, HTTP request name. |
| `src/generator/generate/schemas.ts` | `generateSchemas` | OpenAPI schemas, schema-to-TS handling, `TypeScriptFile`. |
| `src/generator/generate/packageJson.ts` | `renderPackageJson`, `generatePackageJson`, `getPackageJsonIssues` | Config package metadata and output language. |
| `src/generator/generate/languageArtifacts.ts` | `createOutputLanguageArtifacts` | Artifact language conversion and declaration checks. |
| `src/generator/generate/artifacts.ts` | `buildArtifactManifest`, `createGeneratedSdkArtifact`, `createUploadPreviewArtifacts`, `toGeneratedFileTree` | Artifact metadata, path collision checks, language detection. |

### Documentation Generators

| Method | Main dependencies | Result |
| --- | --- | --- |
| `createDocumentationArtifacts` | `buildOperationLookup`, `createOverviewDoc`, `createOperationDoc`, `createTagDoc`, `createReference*Doc`, `createReferenceMetaArtifacts` | Markdown/docs artifacts for generated SDK docs. |
| `createRenderedDocsPreview` | operation collection, docs content renderers, docs utils, SDK usage helpers | Request-scoped rendered docs preview data. |
| `createDocumentationSourceOperationIndex` | `addOperationIds`, `operationDocsPath`, `operationReferencePath`, `tagDocsPath` | Trace map from source operations to generated docs paths. |
| `renderAuthSetup` | security collectors, SDK class name, TS literal rendering | Auth setup docs section. |
| `renderSdkUsage` / preview usage helpers | SDK usage snippet helpers, operation metadata | Code snippets for operation usage. |
| `renderParameterGroups`, `renderRequestBodyDetail`, `renderResponseGroups` | docs content helpers and examples | Human-readable endpoint detail sections. |

Docs generation is largest fan-out area. Keep changes small and fixture-backed
because docs artifacts are produced during `generateOutput`.

### OpenAPI Parser

```mermaid
flowchart TD
  Parse["openapi.parse"] --> V3["src/openapi/v3/index.parse"]
  Parse --> V2["src/openapi/v2/index.parse"]
  V3 --> V3Models["v3 getModels/getModel"]
  V3 --> V3Services["v3 getServices/getOperation"]
  V3 --> V3Server["v3 getServer"]
  V2 --> V2Models["v2 getModels/getModel"]
  V2 --> V2Services["v2 getServices/getOperation"]
  V2 --> V2Server["v2 getServer"]
  V3Models --> CommonType["common parser type/ref/default/enum"]
  V3Services --> CommonOps["common operation/path/sort/sanitize"]
  V2Models --> CommonType
  V2Services --> CommonOps
```

| Method family | Depends on | Result |
| --- | --- | --- |
| `openapi.parse` | `parseV3`, `parseV2` | Version dispatch. |
| `v3/index.parse`, `v2/index.parse` | `getModels`, `getServices`, `getServer` | Internal `Client` model. |
| `getModels` | `getModel` | Model list. |
| `getModel` | composition, properties, refs, enums, defaults, type inference | Internal model shape. |
| `getServices` | operation parsing, path/method traversal | Service groups and operations. |
| `getOperation*` | parameters, request body, responses, security, operation naming | Internal operation shape. |

### Compiler Facade

| Method/class | Depends on | Result |
| --- | --- | --- |
| `TypeScriptFile.add` | internal item buffer | Adds generated AST/string nodes. |
| `TypeScriptFile.addImport` | `compiler.import.named` | Adds import AST nodes. |
| `TypeScriptFile.toString` | `tsNodeToString` | Renders buffered file. |
| `TypeScriptFile.toString` | `tsNodeToString` | Renders buffered file. |
| `compiler.class.*` | `createClassDeclaration`, `createConstructorDeclaration`, `createMethodDeclaration` | Class AST nodes. |
| `compiler.typedef.*` | `createType*` helpers | Type/interface/union/record AST nodes. |
| `compiler.transform.*` | transform and return helpers | Runtime transformer AST nodes. |
| `compiler.types.*` | object/enum/function helpers | Value/type expression AST nodes. |

### Shared Utils

| Utility | Role | Main users |
| --- | --- | --- |
| `getOpenApiSpec` | Load and normalize input | `OpenApiInputService`. |
| `postProcessClient` | Final client normalization after parse | `ClientParserService`. |
| `setUniqueTypeName` / `unique` | Collision-resistant public names | type/service/output generation. |
| `transformTypeName` / `transformServiceName` | Naming conventions | parser and generator helpers. |
| `escapeName` / `unescapeName` | Identifier/comment escaping | parser, compiler, type generation. |
| `sortByName` / `sorterByName` | Deterministic output ordering | parser and generator helpers. |

## Import Hotspots

Most imported files:

| File | Import count | Meaning |
| --- | ---: | --- |
| `src/types/client.ts` | 48 | Central internal model contract. |
| `src/openapi/common/interfaces/client.ts` | 31 | Parser-level client shape contracts. |
| `src/utils/core/config.ts` | 26 | Global current-config state. |
| `src/openapi/index.ts` | 21 | Parser boundary and OpenAPI types. |
| `src/openapi/common/interfaces/Dictionary.ts` | 21 | Common parser dictionary type. |
| `src/types/config.ts` | 15 | Normalized/user config contracts. |
| `src/types/issues.ts` | 15 | Generation issue/error contract. |
| `src/generator/generate/artifacts.ts` | 11 | Artifact manifest/preview contract. |
| `src/generator/compiler/index.ts` | 8 | AST facade. |
| `src/generator/effect-core/GeneratorErrors.ts` | 8 | Typed runtime failure model. |

Largest importers:

| File | Imports | Meaning |
| --- | ---: | --- |
| `src/generator/generate/output.ts` | 21 | Artifact orchestrator and main fan-in point. |
| `src/openapi/v3/parser/getModel.ts` | 20 | Complex schema/model parser. |
| `src/generator/generate/oop.ts` | 15 | Resource-style SDK artifact builder. |
| `src/openapi/v3/parser/getOperationParameter.ts` | 15 | Complex parameter parser. |
| `src/openapi/v3/parser/operation.ts` | 13 | Operation parser. |
| `src/generator/effect-core/GeneratorRuntime.ts` | 12 | Layer graph assembly. |
| `src/generator/effect-core/GeneratorService.ts` | 12 | Runtime stage orchestrator. |
| `src/generator/generate/docs.ts` | 12 | Docs artifact generator. |
| `src/generator/generate/docsPreview.ts` | 12 | Rendered docs preview generator. |
| `src/generator/generate/services.ts` | 12 | Service/resource operation generator. |

## Architectural Notes

- `src/generator/generate/output.ts` is the central artifact planning pipeline. Most SDK artifact changes
  should become one focused generator function plus one output integration point.
- `src/utils/core/config.ts` normalizes and freezes run config; it no longer stores process-global state.
- `src/generator/effect-core` is orchestration, not rendering. Rendering should stay in
  `src/generator/generate/`, parsing in `src/openapi/`, AST building in `src/generator/compiler/`.
- `src/openapi/` owns contract fidelity. Any parser behavior change needs a fixture
  or source OpenAPI contract.
- `src/generator/compiler/` should stay framework-neutral. Generated SDK source should remain
  TypeScript AST/string output without Effect imports.
- Type-only cycles exist because `Client` and parser interfaces reference each
  other. Value-import cycles were not detected in the local AST pass.

## Parity Process

Exact generated-output compatibility is protected by `test/parity/parity.spec.ts`.
The runner regenerates approved fixtures into scoped temporary directories,
compares sorted relative paths and SHA-256 bytes against `test/parity/baseline.json`,
checks compact artifact/file-tree/docs/count metadata, proves two clean-process
baseline runs are identical, and removes temporary output on exit. Any generated
path or byte difference is treated as a regression unless a later OpenSpec change
approves a new output contract.

## Verification

For documentation-only architecture updates:

```sh
bun run --filter @specemit/sdk-generator typecheck
```

For generator behavior changes, add focused fixture-backed tests first, then run
the smallest relevant target:

```sh
bun test packages/sdk-generator/src/generator/generate
bun test packages/sdk-generator/src/openapi
bun test packages/sdk-generator/src/generator/effect-core
bun run --filter @specemit/sdk-generator check
```
