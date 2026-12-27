# Spec Emit: OpenAPI/Postman Conversion and MCP Generation Implementation Plan

**Status:** Implementation-ready  
**Project:** Spec Emit  
**Architecture:** TypeScript-first Turborepo, Next.js App Router, Fumadocs, Effect  
**Scope:** OpenAPI ↔ Postman conversion and OpenAPI → MCP source generation  
**Deferred:** Scalar rendering and Scalar-specific documentation UI

---

## 1. Executive summary

Spec Emit will add three production features around one canonical API contract pipeline:

1. **OpenAPI → Postman Collection**
   - Use `openapi-to-postmanv2`.
   - Support OpenAPI 3.0, OpenAPI 3.1, and existing Swagger 2.0 input where the upstream converter supports it.
   - Return a Postman Collection v2.1-compatible JSON artifact plus a conversion report and artifact manifest.

2. **Postman Collection → OpenAPI**
   - Use `@scalar/postman-to-openapi`.
   - Produce a canonical OpenAPI 3.1 JSON document for downstream SDK, docs, and MCP generation.
   - Return conversion diagnostics that distinguish inferred contract information from information explicitly present in the collection.

3. **OpenAPI → MCP server**
   - Use Orval's MCP generator as the HTTP client and operation-handler generation engine.
   - Support **Zod** and **Valibot** as selectable generated validation libraries.
   - Do not ship Orval's generated MCP server scaffold unchanged. Spec Emit will generate its own MCP v2-compatible server scaffold around Orval-generated handlers.
   - Generate one MCP tool per selected OpenAPI operation.
   - Generate stdio first and add Streamable HTTP from the same `createServer()` factory.

The system will treat **OpenAPI 3.1 JSON as the canonical internal representation**. Postman is an import/export format; MCP, SDK, and Fumadocs documentation consume the normalized OpenAPI document.

---

## 2. Confirmed decisions

| Capability | Decision |
|---|---|
| OpenAPI → Postman | `openapi-to-postmanv2` |
| Postman → OpenAPI | `@scalar/postman-to-openapi` |
| OpenAPI → Scalar | Rejected for this phase; defer |
| OpenAPI → MCP | Orval MCP generation |
| MCP schema libraries | Zod and Valibot |
| Default MCP schema library | Zod |
| Canonical internal contract | OpenAPI 3.1 JSON |
| Generation orchestration | Effect services and layers |
| API host | Existing Next.js application route handlers |
| Documentation | Existing Fumadocs engine |
| UI | Existing `components` package based on shadcn |
| Generated MCP SDK target | Official MCP TypeScript SDK v2 |
| Initial MCP transport | stdio |
| Remote MCP transport | Streamable HTTP after stdio is stable |
| Scalar UI/reference | Explicitly out of scope |

---

## 3. Goals

### 3.1 Product goals

- Allow users to upload an OpenAPI or Postman document and immediately select compatible outputs.
- Keep OpenAPI as the single source of truth for SDKs, Fumadocs docs, Postman export, and MCP generation.
- Produce deterministic, reproducible artifacts.
- Provide a compatibility report instead of silently dropping unsupported information.
- Preserve source provenance, generator versions, hashes, and normalized options in every artifact.
- Compile and validate generated MCP projects before returning them.
- Support large, real-world OpenAPI 3.0 and 3.1 specifications without making the Next.js application unstable.
- Ensure generated MCP tools are safe, understandable, and filtered to a practical tool count.

### 3.2 Engineering goals

- Keep external converter packages behind adapters.
- Reuse the existing Effect-based generation style.
- Avoid coupling API routes, React components, or Fumadocs pages directly to Orval, Scalar, or Postman package APIs.
- Parse and normalize an uploaded specification once, then reuse the result across all requested outputs.
- Make Zod and Valibot backends interchangeable behind a stable internal interface.
- Make generated project scaffolding owned by Spec Emit rather than by a third-party generator.
- Establish fixture-driven regression tests before exposing conversion publicly.

---

## 4. Non-goals

The following are deliberately excluded from the first implementation:

- Rendering OpenAPI with Scalar.
- Hosting generated MCP servers on behalf of users.
- Executing Postman pre-request scripts or tests.
- Converting Postman environments into production secret stores.
- Preserving every Postman-only feature inside OpenAPI.
- Automatic OAuth authorization-code flows inside generated MCP servers.
- Exposing credentials as MCP tool arguments.
- Fetching unrestricted remote OpenAPI URLs or remote `$ref` URLs.
- Editing or synchronizing an existing Postman collection. The upstream `syncCollection` capability can be added later.
- Guaranteeing byte-for-byte round trips between OpenAPI and Postman.
- Generating one giant MCP server for every operation in extremely large specifications without filtering.
- Supporting arbitrary user-provided templates or executable generation hooks.
- Running generation in the Edge runtime.

---

## 5. Architecture principles

### 5.1 Canonical OpenAPI first

All generation paths converge on a canonical OpenAPI document:

```text
OpenAPI upload ───────────────────────────────┐
                                              │
Postman upload                                │
  └─ @scalar/postman-to-openapi ─────────────┤
                                              ▼
                                   Parse and validate
                                              │
                                   Canonical OpenAPI 3.1
                                              │
                ┌─────────────────────────────┼─────────────────────────┐
                ▼                             ▼                         ▼
        SDK generator                  Fumadocs docs             Artifact outputs
                                                                  ├─ Postman
                                                                  └─ MCP
```

Do not create separate parsing logic for SDK generation, documentation generation, Postman conversion, and MCP generation.

### 5.2 Third-party packages are adapters, not domain APIs

Application code must call Spec Emit interfaces such as:

```ts
OpenApiToPostman.convert(...)
PostmanToOpenApi.convert(...)
McpGenerator.generate(...)
```

It must not call `openapi-to-postmanv2`, `@scalar/postman-to-openapi`, or Orval directly from route handlers or UI code.

### 5.3 Generated files are immutable output

Files inside generated output directories must be considered disposable. User-editable configuration is placed outside generated directories or represented through generator options.

### 5.4 Diagnostics are first-class output

Every pipeline returns:

- generated artifact;
- warnings;
- unsupported features;
- inferred features;
- operation counts;
- source and output versions;
- generator/package versions;
- input and output hashes.

A successful conversion with warnings is not treated as a silent success.

### 5.5 Secure defaults

- No remote reference fetching by default.
- No secret values embedded in generated code.
- No Postman script execution.
- No unbounded conversion or generation.
- No shell command built from user input.
- No user-controlled output paths.

---

## 6. Proposed Turborepo structure

### 6.1 Target structure

```text
apps/
  web/
    app/
      api/
        v1/
          convert/
            openapi-to-postman/route.ts
            postman-to-openapi/route.ts
          generate/
            mcp/route.ts
      (product)/
        generators/
          postman/
          mcp/
    content/
      docs/
        generators/
          postman.mdx
          mcp.mdx
          mcp-zod.mdx
          mcp-valibot.mdx

packages/
  generator-core/                 # New: shared Effect generation infrastructure
  spec-core/                      # New: parsing, validation, canonical OpenAPI, operation IR
  spec-converters/                # New: OpenAPI/Postman adapters
  mcp-generator/                  # New: Orval orchestration and MCP assembly
  mcp-generator-templates/        # New: generated MCP project templates

  sdk-generator/                  # Existing; remains SDK-specific
  sdk-generator-templates/        # Existing
  components/                     # Existing shadcn-based components

  test-fixtures/                  # New or existing shared fixture package
```

### 6.2 Why these packages should be separate

#### `generator-core`

Extract reusable infrastructure currently embedded in `sdk-generator`:

- temporary workspaces;
- artifact file model;
- deterministic hashing;
- formatting;
- ZIP creation;
- manifest creation;
- diagnostics;
- timeouts;
- Effect services and layers;
- logging and tracing helpers.

This prevents `mcp-generator` from depending on a package named `sdk-generator` for generic behavior.

#### `spec-core`

Own all API-contract concerns shared by SDKs, docs, Postman, and MCP:

- input detection;
- JSON/YAML parsing;
- OpenAPI version detection;
- validation;
- normalization to OpenAPI 3.1;
- safe reference handling;
- canonical serialization;
- operation extraction;
- deterministic `operationId` completion;
- security-scheme extraction;
- compatibility diagnostics;
- source provenance.

#### `spec-converters`

Wrap conversion packages:

- `openapi-to-postmanv2`;
- `@scalar/postman-to-openapi`;
- optional Postman output validation utilities.

No UI, route-handler, storage, or Fumadocs code belongs here.

#### `mcp-generator`

Own the generation workflow:

- operation filtering;
- Orval programmatic invocation;
- Orval output normalization;
- Zod path;
- Valibot path;
- MCP operation intermediate representation;
- generated project validation;
- package manifest generation.

#### `mcp-generator-templates`

Own project scaffolding:

- `package.json`;
- `tsconfig.json`;
- `.env.example`;
- `README.md`;
- `src/create-server.ts`;
- `src/stdio.ts`;
- `src/http.ts`;
- `src/auth.ts`;
- `src/config.ts`;
- Dockerfile;
- Spec Emit manifest template.

### 6.3 Package dependency rules

```text
apps/web
  ├─> components
  ├─> spec-core
  ├─> spec-converters
  └─> mcp-generator

mcp-generator
  ├─> generator-core
  ├─> spec-core
  └─> mcp-generator-templates

spec-converters
  ├─> generator-core
  └─> spec-core

sdk-generator
  ├─> generator-core       # gradual migration
  └─> spec-core            # gradual migration

components
  └─> contracts/types only; never Node-only generators

template packages
  └─> no dependency on apps/web
```

No package may import from `apps/web`.

---

## 7. Core domain model

Use Effect Schema for internal request decoding and tagged error models. Generated Zod or Valibot code is a product output choice, not the schema library that must control the internal architecture.

### 7.1 Specification input

```ts
export type SpecificationInput =
  | {
      readonly kind: 'text'
      readonly filename?: string
      readonly content: string
    }
  | {
      readonly kind: 'bytes'
      readonly filename?: string
      readonly content: Uint8Array
    }
```

Do not accept arbitrary output paths or file-system paths from API requests.

### 7.2 Source format

```ts
export type SpecificationFormat =
  | 'openapi-json'
  | 'openapi-yaml'
  | 'swagger-json'
  | 'swagger-yaml'
  | 'postman-collection'
```

### 7.3 Canonical specification

```ts
export interface CanonicalOpenApi {
  readonly document: Record<string, unknown>
  readonly openapiVersion: string
  readonly sourceFormat: SpecificationFormat
  readonly sourceVersion?: string

  readonly rawSha256: string
  readonly canonicalSha256: string

  readonly operationCount: number
  readonly webhookCount: number
  readonly schemaCount: number

  readonly diagnostics: readonly Diagnostic[]
  readonly provenance: SourceProvenance
}
```

The canonical `document` is OpenAPI 3.1 JSON. Preserve the original input separately when persistence is enabled.

### 7.4 Provenance

```ts
export type ProvenanceTrust =
  | 'first_party'
  | 'community_modeled'
  | 'third_party_generated'
  | 'user_uploaded'

export interface SourceProvenance {
  readonly trust: ProvenanceTrust
  readonly sourceName?: string
  readonly sourceUrl?: string
  readonly repositoryUrl?: string
  readonly upstreamCommit?: string
  readonly fetchedAt?: string
  readonly uploadedAt?: string
}
```

This aligns with Spec Emit's existing showcase provenance requirements.

### 7.5 Diagnostics

```ts
export type DiagnosticSeverity = 'info' | 'warning' | 'error'

export interface Diagnostic {
  readonly code: string
  readonly severity: DiagnosticSeverity
  readonly message: string

  readonly source:
    | 'parser'
    | 'normalizer'
    | 'postman-import'
    | 'postman-export'
    | 'orval'
    | 'mcp-schema'
    | 'mcp-server'
    | 'compiler'

  readonly pointer?: string
  readonly operationId?: string
  readonly path?: string
  readonly method?: string

  readonly inferred?: boolean
  readonly dropped?: boolean
  readonly details?: Readonly<Record<string, unknown>>
}
```

Diagnostic codes must be stable and testable, for example:

```text
POSTMAN_SCRIPT_DROPPED
POSTMAN_VARIABLE_UNRESOLVED
OPENAPI_EXTERNAL_REF_BLOCKED
OPENAPI_OPERATION_ID_GENERATED
OPENAPI_OPERATION_ID_DUPLICATE
MCP_OPERATION_EXCLUDED
MCP_UNSUPPORTED_REQUEST_BODY
MCP_AUTH_REQUIRES_RUNTIME_SECRET
MCP_SCHEMA_FALLBACK_UNKNOWN
ORVAL_GENERATION_WARNING
GENERATED_PROJECT_TYPECHECK_FAILED
```

### 7.6 Artifact manifest

```ts
export interface ArtifactManifest {
  readonly schemaVersion: 1
  readonly artifactId: string
  readonly artifactType:
    | 'openapi'
    | 'postman'
    | 'mcp-server'
    | 'sdk'
    | 'docs'

  readonly createdAt: string
  readonly source: {
    readonly format: SpecificationFormat
    readonly rawSha256: string
    readonly canonicalSha256: string
  }

  readonly generator: {
    readonly name: string
    readonly version: string
    readonly templateVersion?: string
    readonly dependencies: Readonly<Record<string, string>>
  }

  readonly options: Readonly<Record<string, unknown>>
  readonly operationCount: number
  readonly includedOperationIds: readonly string[]
  readonly excludedOperationIds: readonly string[]
  readonly warnings: readonly Diagnostic[]
  readonly files: readonly {
    readonly path: string
    readonly sha256: string
    readonly size: number
  }[]
}
```

The manifest must be included in MCP ZIPs and returned with JSON conversions.

---

## 8. Shared Effect services

### 8.1 Services

```ts
export class SpecificationService extends Context.Tag(
  '@specemit/SpecificationService',
)<SpecificationService, {
  readonly canonicalize: (
    input: SpecificationInput,
    options: CanonicalizationOptions,
  ) => Effect.Effect<CanonicalOpenApi, SpecificationError>
}>() {}

export class TemporaryWorkspace extends Context.Tag(
  '@specemit/TemporaryWorkspace',
)<TemporaryWorkspace, {
  readonly withWorkspace: <A, E, R>(
    use: (workspace: Workspace) => Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E | WorkspaceError, R>
}>() {}

export class ArtifactWriter extends Context.Tag(
  '@specemit/ArtifactWriter',
)<ArtifactWriter, {
  readonly writeFiles: (
    workspace: Workspace,
    files: readonly GeneratedFile[],
  ) => Effect.Effect<void, ArtifactWriteError>
}>() {}

export class ArtifactArchiver extends Context.Tag(
  '@specemit/ArtifactArchiver',
)<ArtifactArchiver, {
  readonly zip: (
    directory: string,
  ) => Effect.Effect<Uint8Array, ArchiveError>
}>() {}

export class ArtifactHasher extends Context.Tag(
  '@specemit/ArtifactHasher',
)<ArtifactHasher, {
  readonly sha256: (
    value: string | Uint8Array,
  ) => Effect.Effect<string>
}>() {}
```

### 8.2 Resource safety

Use `Effect.acquireRelease` for temporary directories:

```ts
const withTemporaryWorkspace = Effect.acquireUseRelease(
  createTemporaryWorkspace,
  useWorkspace,
  removeTemporaryWorkspace,
)
```

Cleanup must happen after success, failure, interruption, or timeout.

### 8.3 Error model

Use tagged errors rather than throwing generic `Error` objects:

```ts
export class InvalidSpecificationError extends Data.TaggedError(
  'InvalidSpecificationError',
)<{
  readonly diagnostics: readonly Diagnostic[]
}> {}

export class ConversionError extends Data.TaggedError(
  'ConversionError',
)<{
  readonly converter: 'openapi-to-postman' | 'postman-to-openapi'
  readonly cause?: unknown
  readonly diagnostics: readonly Diagnostic[]
}> {}

export class McpGenerationError extends Data.TaggedError(
  'McpGenerationError',
)<{
  readonly phase:
    | 'prepare'
    | 'orval'
    | 'schemas'
    | 'templates'
    | 'format'
    | 'typecheck'
    | 'archive'
  readonly cause?: unknown
  readonly diagnostics: readonly Diagnostic[]
}> {}
```

Map these errors to stable API error codes in the Next.js layer.

---

## 9. Canonical OpenAPI pipeline

### 9.1 Pipeline

```text
Read bytes/text
  ↓
Enforce input limits
  ↓
Detect JSON or YAML
  ↓
Detect OpenAPI, Swagger, or Postman
  ↓
Parse
  ↓
Convert Postman to OpenAPI when required
  ↓
Validate source document
  ↓
Normalize to canonical OpenAPI 3.1
  ↓
Block or resolve references according to policy
  ↓
Generate missing operationIds in a working copy
  ↓
Canonical stable serialization
  ↓
Hash
  ↓
Extract operations/security/schemas
  ↓
Return CanonicalOpenApi + diagnostics
```

### 9.2 Canonicalization rules

- Normalize OpenAPI 3.0 and supported Swagger 2.0 documents to OpenAPI 3.1 for internal processing.
- Preserve the original source version in metadata.
- Sort object keys only for hashing and deterministic artifact generation; do not reorder arrays whose order is meaningful.
- Preserve vendor extensions unless they are explicitly unsafe.
- Do not dereference recursively into one enormous document unless a generator requires it.
- Bundle internal references when possible.
- Block external URL references by default.
- Optionally allow local multi-file uploads in a later milestone.
- Never mutate the user's original input object.

### 9.3 Deterministic operation IDs

Every operation supplied to Orval must have a unique `operationId`.

Fallback algorithm:

```ts
function createOperationId(method: string, path: string): string {
  const normalizedPath = path
    .replace(/[{}]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((part, index) =>
      index === 0
        ? part.toLowerCase()
        : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join('')

  return `${method.toLowerCase()}${normalizedPath
    .charAt(0)
    .toUpperCase()}${normalizedPath.slice(1)}`
}
```

When a collision exists, append a short stable hash derived from method and path.

Record generated IDs in diagnostics, but do not rewrite the user's stored original document unless explicitly requested.

---

## 10. OpenAPI → Postman implementation

### 10.1 Package

Use:

```text
openapi-to-postmanv2
```

Wrap its callback API in one Effect adapter.

### 10.2 Public service contract

```ts
export interface OpenApiToPostmanOptions {
  readonly folderStrategy?: 'Tags' | 'Paths'
  readonly requestNameSource?: 'Fallback' | 'URL'
  readonly requestParametersResolution?: 'Example' | 'Schema'
  readonly exampleParametersResolution?: 'Example' | 'Schema'
  readonly includeAuthInfoInExample?: boolean
  readonly schemaFaker?: boolean
}

export interface OpenApiToPostmanResult {
  readonly collection: Record<string, unknown>
  readonly filename: string
  readonly diagnostics: readonly Diagnostic[]
  readonly manifest: ArtifactManifest
}

export class OpenApiToPostman extends Context.Tag(
  '@specemit/OpenApiToPostman',
)<OpenApiToPostman, {
  readonly convert: (
    specification: CanonicalOpenApi,
    options: OpenApiToPostmanOptions,
  ) => Effect.Effect<
    OpenApiToPostmanResult,
    ConversionError
  >
}>() {}
```

### 10.3 Adapter behavior

1. Accept only a validated canonical OpenAPI object.
2. Convert it using `{ type: 'json', data: document }`.
3. Map curated Spec Emit options to upstream options.
4. Reject `result: false` as `ConversionError`.
5. Extract `output[0].data`.
6. Validate the result as a Postman Collection.
7. Canonically serialize the collection.
8. Generate a `.postman_collection.json` filename.
9. Generate manifest and diagnostics.
10. Return JSON directly or as a downloadable file.

### 10.4 Suggested default options

```ts
const defaultOptions: OpenApiToPostmanOptions = {
  folderStrategy: 'Tags',
  requestNameSource: 'Fallback',
  requestParametersResolution: 'Example',
  exampleParametersResolution: 'Example',
  includeAuthInfoInExample: false,
  schemaFaker: true,
}
```

Do not expose every upstream option in the first UI. Add an advanced options section only for options with a clear product use case.

### 10.5 Effect wrapper

```ts
const convertWithPostman = (
  document: Record<string, unknown>,
  options: OpenApiToPostmanOptions,
) =>
  Effect.async<
    Record<string, unknown>,
    ConversionError
  >((resume) => {
    Converter.convert(
      { type: 'json', data: document },
      options,
      (error, result) => {
        if (error || !result?.result || !result.output?.[0]) {
          resume(
            Effect.fail(
              new ConversionError({
                converter: 'openapi-to-postman',
                cause: error,
                diagnostics: [
                  {
                    code: 'OPENAPI_TO_POSTMAN_FAILED',
                    severity: 'error',
                    source: 'postman-export',
                    message:
                      result?.reason ??
                      'OpenAPI to Postman conversion failed',
                  },
                ],
              }),
            ),
          )
          return
        }

        resume(Effect.succeed(result.output[0].data))
      },
    )
  })
```

### 10.6 Output validation

Add `postman-collection` as a validation and normalization layer only when needed:

```ts
const normalized = new Collection(collection).toJSON()
```

Do not use it as the primary converter.

### 10.7 Compatibility diagnostics

Report, at minimum:

- callbacks or webhooks omitted from the collection;
- multiple server URLs collapsed into variables;
- unsupported security combinations;
- JSON Schema keywords that could not be represented in examples;
- generated example values;
- missing examples;
- recursive schemas truncated by the converter;
- unsupported media types.

### 10.8 Acceptance criteria

- Converts representative OpenAPI 3.0 and 3.1 fixtures.
- Produces a valid Postman Collection v2.1 object.
- Preserves methods, paths, query parameters, path parameters, headers, request bodies, examples, and primary authentication configuration.
- Generates stable output for the same canonical specification and options.
- Returns diagnostics rather than silently ignoring unsupported constructs.
- Does not fetch external references during conversion.
- Never embeds actual user secrets.

---

## 11. Postman → OpenAPI implementation

### 11.1 Package

Use:

```text
@scalar/postman-to-openapi
```

### 11.2 Public service contract

```ts
export interface PostmanToOpenApiOptions {
  readonly outputFormat?: 'json' | 'yaml'
  readonly includeProvenanceExtension?: boolean
}

export interface PostmanToOpenApiResult {
  readonly openapi: CanonicalOpenApi
  readonly serialized: string
  readonly filename: string
  readonly diagnostics: readonly Diagnostic[]
  readonly manifest: ArtifactManifest
}

export class PostmanToOpenApi extends Context.Tag(
  '@specemit/PostmanToOpenApi',
)<PostmanToOpenApi, {
  readonly convert: (
    input: SpecificationInput,
    options: PostmanToOpenApiOptions,
  ) => Effect.Effect<
    PostmanToOpenApiResult,
    ConversionError | InvalidSpecificationError
  >
}>() {}
```

### 11.3 Conversion flow

```text
Input limits
  ↓
Parse JSON
  ↓
isPostmanCollection
  ↓
convert
  ↓
Validate generated OpenAPI
  ↓
Normalize to canonical OpenAPI 3.1
  ↓
Extract diagnostics
  ↓
Serialize JSON or YAML
  ↓
Manifest
```

### 11.4 Inference policy

A Postman collection usually contains examples rather than a complete API contract. The output may infer:

- request-body schemas;
- response schemas;
- field types;
- content types;
- server variables;
- operation names.

The product must not present inferred data as authoritative. Keep inference information in the artifact manifest and compatibility report.

Recommended manifest metadata:

```json
{
  "source": "postman",
  "contractCompleteness": "inferred",
  "inferredSections": [
    "requestBodies",
    "responses",
    "schemas"
  ]
}
```

Do not add `x-specemit-*` fields to the OpenAPI document by default. Keep the generated document portable and keep provenance in the sidecar manifest.

### 11.5 Features that cannot be represented directly

Generate diagnostics for:

- pre-request scripts;
- test scripts;
- collection runner behavior;
- dynamic variables;
- environment values not included in the collection;
- request chaining;
- example-specific headers that conflict with operation-level headers;
- duplicated requests for the same method and path;
- multiple response examples with incompatible shapes;
- disabled query/header values;
- file paths from a local Postman export.

### 11.6 Acceptance criteria

- Detects valid Postman collections before conversion.
- Produces a valid canonical OpenAPI 3.1 document.
- Supports nested folders and inherited request configuration.
- Preserves paths, methods, parameters, request bodies, saved response examples, and supported auth.
- Reports dropped scripts and unresolved variables.
- Produces JSON and YAML serialization from the same canonical object.
- Allows the generated OpenAPI to flow directly into existing SDK and Fumadocs generation.
- Allows the generated OpenAPI to flow directly into MCP generation.

---

## 12. OpenAPI → MCP architecture

### 12.1 Key design decision

Use Orval for:

- OpenAPI operation traversal;
- generated TypeScript HTTP models;
- generated fetch client;
- generated operation handlers;
- native Zod tool schema generation in the Zod path.

Do not treat Orval's generated `server.ts` as the final artifact. Spec Emit owns the final MCP server scaffold because:

- the generated scaffold must target the official MCP v2 packages;
- the generated scaffold must support both Zod and Valibot;
- authentication, environment configuration, operation filtering, transport, logging, and package layout are Spec Emit product concerns;
- generated runtime dependencies must be pinned and reproducible.

### 12.2 Generation pipeline

```text
Canonical OpenAPI 3.1
  ↓
Apply operation filters
  ↓
Ensure deterministic unique operationIds
  ↓
Build McpOperationIR
  ↓
Write working OpenAPI JSON
  ↓
Run Orval client: "mcp", mode: "single"
  ↓
Keep generated handlers/http client/http models
  ↓
Generate schema backend
  ├─ Zod: reuse/normalize Orval Zod schemas
  └─ Valibot: emit schemas from operation IR
  ↓
Render Spec Emit MCP v2 server scaffold
  ↓
Render auth/config/transport files
  ↓
Render package.json/README/.env.example
  ↓
Format
  ↓
Install-free TypeScript typecheck against workspace dependencies
  ↓
Run generated-server smoke tests
  ↓
Manifest and ZIP
```

### 12.3 MCP generation options

```ts
export type McpSchemaLibrary = 'zod' | 'valibot'
export type McpTransport =
  | 'stdio'
  | 'streamable-http'
  | 'both'

export interface McpOperationFilter {
  readonly includeTags?: readonly string[]
  readonly excludeTags?: readonly string[]

  readonly includeOperationIds?: readonly string[]
  readonly excludeOperationIds?: readonly string[]

  readonly includeMethods?: readonly string[]
  readonly includeDeprecated?: boolean
  readonly includeInternal?: boolean
  readonly readOnlyOnly?: boolean
}

export interface McpGenerationOptions {
  readonly packageName: string
  readonly serverName: string
  readonly serverVersion: string

  readonly schemaLibrary: McpSchemaLibrary
  readonly transport: McpTransport

  readonly baseUrl:
    | { readonly mode: 'spec-default' }
    | { readonly mode: 'fixed'; readonly value: string }
    | { readonly mode: 'environment'; readonly variable: string }

  readonly operations?: McpOperationFilter
  readonly authentication: McpAuthenticationOptions

  readonly includeDockerfile?: boolean
  readonly includeOpenApiSource?: boolean
  readonly packageManager?: 'pnpm' | 'npm' | 'bun'
}
```

### 12.4 Public service contract

```ts
export interface McpGenerationResult {
  readonly archive: Uint8Array
  readonly filename: string
  readonly manifest: ArtifactManifest
  readonly diagnostics: readonly Diagnostic[]
}

export class McpGenerator extends Context.Tag(
  '@specemit/McpGenerator',
)<McpGenerator, {
  readonly generate: (
    specification: CanonicalOpenApi,
    options: McpGenerationOptions,
  ) => Effect.Effect<
    McpGenerationResult,
    McpGenerationError
  >
}>() {}
```

---

## 13. MCP operation intermediate representation

Do not generate server files directly from arbitrary OpenAPI objects. Convert every operation into a normalized IR.

```ts
export interface McpOperationIR {
  readonly operationId: string
  readonly toolName: string
  readonly handlerName: string

  readonly method:
    | 'GET'
    | 'POST'
    | 'PUT'
    | 'PATCH'
    | 'DELETE'
    | 'HEAD'
    | 'OPTIONS'
    | 'TRACE'

  readonly path: string
  readonly tags: readonly string[]

  readonly title: string
  readonly description?: string
  readonly deprecated: boolean

  readonly input: {
    readonly path?: McpSchemaIR
    readonly query?: McpSchemaIR
    readonly headers?: McpSchemaIR
    readonly cookies?: McpSchemaIR
    readonly body?: McpSchemaIR
  }

  readonly output?: McpSchemaIR

  readonly security: readonly McpSecurityRequirement[]

  readonly annotations: {
    readonly readOnlyHint?: boolean
    readonly destructiveHint?: boolean
    readonly idempotentHint?: boolean
    readonly openWorldHint?: boolean
  }
}
```

### 13.1 Schema IR

```ts
export interface McpSchemaIR {
  readonly exportName: string
  readonly required: boolean
  readonly jsonSchema: Record<string, unknown>
  readonly sourcePointer?: string
}
```

### 13.2 Tool names

Use `operationId` as the preferred tool name after sanitization.

Rules:

- lowercase or camelCase;
- ASCII letters, numbers, underscore, and hyphen only;
- deterministic;
- unique;
- no spaces;
- no leading number;
- append stable hash when names collide.

Example:

```text
getUserById
createSubscription
deletePaymentMethod
```

### 13.3 Input envelope

Use grouped parameters to avoid collisions:

```ts
{
  pathParams: {
    userId: '123'
  },
  queryParams: {
    include: ['profile', 'roles']
  },
  headerParams: {
    'x-request-id': 'request-1'
  },
  cookieParams: {},
  bodyParams: {
    name: 'Mustafa'
  }
}
```

Only include groups present in the operation.

The group names must match Orval-generated handler argument names. Add compile-time fixture tests for path, query, header, cookie, JSON body, multipart body, and form-urlencoded body operations.

### 13.4 Output schema selection

Select output schemas using this order:

1. explicit `200`;
2. explicit `201`;
3. another explicit `2xx`;
4. `default`;
5. no output schema.

For `204`, do not generate an output schema.

When multiple successful responses have incompatible schemas:

- use a union when the schema backend can represent it safely;
- otherwise choose the primary response and emit a warning;
- preserve all status information in generated HTTP models.

### 13.5 MCP annotations

Default mapping:

| HTTP method | readOnly | destructive | idempotent |
|---|---:|---:|---:|
| GET | true | false | true |
| HEAD | true | false | true |
| OPTIONS | true | false | true |
| POST | false | unknown | false |
| PUT | false | unknown | true |
| PATCH | false | unknown | false |
| DELETE | false | true | true |

Support vendor overrides:

```yaml
x-specemit-mcp:
  readOnlyHint: false
  destructiveHint: true
  idempotentHint: false
  openWorldHint: true
```

Treat annotations as model hints, not authorization controls.

---

## 14. Orval integration

### 14.1 Use the programmatic API

Do not spawn the Orval CLI with user-provided arguments.

```ts
import { generate } from 'orval'

await generate(
  {
    input: {
      target: openApiFile,
    },
    output: {
      mode: 'single',
      client: 'mcp',
      baseUrl,
      target: handlersFile,
      schemas: httpSchemasDirectory,
    },
  },
  workspace.root,
  {
    throwOnError: true,
  },
)
```

### 14.2 Working directory layout

```text
tmp/specemit-<id>/
  input/
    openapi.json

  orval/
    handlers.ts
    http-client.ts
    http-schemas/
    server.ts
    tool-schemas.zod.ts

  output/
    <generated MCP project>
```

### 14.3 Files retained from Orval

Keep:

- `handlers.ts`;
- `http-client.ts`;
- `http-schemas/**`;
- `tool-schemas.zod.ts` for the Zod backend, after compatibility checks.

Discard or replace:

- Orval-generated `server.ts`;
- Orval-generated package scaffold;
- transport setup not controlled by Spec Emit.

### 14.4 Orval compatibility adapter

Create:

```ts
export interface OrvalOutput {
  readonly handlersFile: string
  readonly httpClientFile: string
  readonly httpSchemasDirectory: string
  readonly zodToolSchemasFile?: string
}

export class OrvalMcpAdapter extends Context.Tag(
  '@specemit/OrvalMcpAdapter',
)<OrvalMcpAdapter, {
  readonly generate: (
    specificationFile: string,
    options: OrvalAdapterOptions,
  ) => Effect.Effect<OrvalOutput, McpGenerationError>
}>() {}
```

This is the only module allowed to depend on Orval's output filenames and conventions.

### 14.5 Pin and test Orval

- Pin an exact Orval version.
- Store the pinned version in the artifact manifest.
- Snapshot a small generated project.
- Typecheck a generated project on every dependency upgrade.
- Use Renovate or Dependabot to open controlled upgrades.
- Never auto-merge Orval upgrades without fixture regeneration.

---

## 15. Zod MCP backend

### 15.1 Strategy

The Zod backend is the default and first complete implementation.

Use:

```text
orval
zod >= 4.2
@modelcontextprotocol/server
```

Orval produces per-operation Zod schemas. Spec Emit combines those group schemas into one MCP v2-compatible root object.

Example generated registration:

```ts
import { McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'

import {
  GetUserByIdParams,
  GetUserByIdResponse,
} from './generated/tool-schemas.zod'

import {
  getUserByIdHandler,
} from './generated/handlers'

export function registerGetUserById(server: McpServer) {
  return server.registerTool(
    'getUserById',
    {
      title: 'Get user by ID',
      description: 'Returns a single user.',
      inputSchema: z.object({
        pathParams: GetUserByIdParams,
      }),
      outputSchema: GetUserByIdResponse,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    (args) => getUserByIdHandler(args, createRequestOptions()),
  )
}
```

### 15.2 Zod compatibility checks

Validate generated schemas for:

- Zod v4 imports;
- unsupported imports;
- invalid format mappings;
- recursive schemas;
- discriminated unions;
- nullable values;
- `additionalProperties`;
- integer versus number;
- date and binary formats.

If Orval outputs an incompatible schema, fail the generated-project typecheck rather than returning broken source.

---

## 16. Valibot MCP backend

### 16.1 Strategy

Orval's MCP output is Zod-oriented. The Valibot backend therefore uses:

- Orval-generated HTTP client and handlers;
- the shared `McpOperationIR`;
- a Spec Emit Valibot schema emitter;
- the same Spec Emit MCP v2 server templates.

Use:

```text
valibot
@valibot/to-json-schema
@modelcontextprotocol/server
```

A JSON Schema → Valibot code generator may be used behind an adapter to bootstrap support, but it must not become part of the public architecture. Pin it, fixture-test it, and keep the option to replace it with a native emitter.

### 16.2 Schema emitter contract

```ts
export interface SchemaEmitter {
  readonly library: 'zod' | 'valibot'

  readonly emitInputSchema: (
    operation: McpOperationIR,
  ) => Effect.Effect<GeneratedSchemaModule, McpGenerationError>

  readonly emitOutputSchema: (
    operation: McpOperationIR,
  ) => Effect.Effect<
    GeneratedSchemaModule | undefined,
    McpGenerationError
  >
}
```

### 16.3 Generated Valibot registration

```ts
import { McpServer } from '@modelcontextprotocol/server'
import { toStandardJsonSchema } from '@valibot/to-json-schema'
import * as v from 'valibot'

import {
  GetUserByIdInput,
  GetUserByIdOutput,
} from './generated/tool-schemas.valibot'

import {
  getUserByIdHandler,
} from './generated/handlers'

export function registerGetUserById(server: McpServer) {
  return server.registerTool(
    'getUserById',
    {
      title: 'Get user by ID',
      description: 'Returns a single user.',
      inputSchema: toStandardJsonSchema(GetUserByIdInput),
      outputSchema: toStandardJsonSchema(GetUserByIdOutput),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    (args) => getUserByIdHandler(args, createRequestOptions()),
  )
}
```

### 16.4 Unsupported JSON Schema policy

For unsupported schema constructs:

1. preserve the original JSON Schema in diagnostics;
2. attempt a safe approximation;
3. use `v.unknown()` only as a final fallback;
4. emit `MCP_SCHEMA_FALLBACK_UNKNOWN`;
5. mark the compatibility report as degraded;
6. never generate arbitrary executable code from extension strings.

### 16.5 Valibot acceptance criteria

- Generated project uses no Zod dependency.
- Every registered input and output schema is wrapped with `toStandardJsonSchema`.
- Generated handlers typecheck against Valibot-inferred argument shapes.
- Basic, nested, recursive, nullable, enum, union, array, object, and additional-properties fixtures compile.
- Unsupported keywords produce diagnostics and deterministic fallbacks.
- The generated server passes the same MCP smoke tests as the Zod server.

---

## 17. Generated MCP project structure

```text
<package-name>/
  src/
    generated/
      handlers.ts
      http-client.ts
      http-schemas/
      tool-schemas.zod.ts
      # or tool-schemas.valibot.ts

    auth/
      index.ts
      security-schemes.ts

    server/
      create-server.ts
      register-tools.ts
      operations/
        get-user-by-id.ts
        create-user.ts

    transports/
      stdio.ts
      streamable-http.ts

    config.ts
    index.ts

  openapi/
    openapi.json

  test/
    server.test.ts
    schemas.test.ts

  .env.example
  .gitignore
  Dockerfile
  README.md
  package.json
  tsconfig.json
  specemit.manifest.json
```

### 17.1 Generated `package.json`

Generate only required dependencies:

#### Zod stdio

```json
{
  "type": "module",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsx src/transports/stdio.ts",
    "start": "node dist/transports/stdio.js",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@modelcontextprotocol/server": "<pinned>",
    "zod": "<pinned>"
  },
  "devDependencies": {
    "@types/node": "<pinned>",
    "tsx": "<pinned>",
    "typescript": "<pinned>",
    "vitest": "<pinned>"
  }
}
```

#### Valibot stdio

Replace `zod` with:

```json
{
  "valibot": "<pinned>",
  "@valibot/to-json-schema": "<pinned>"
}
```

Add Hono/MCP HTTP middleware only when Streamable HTTP is selected.

---

## 18. MCP authentication design

### 18.1 Rules

- Credentials are server configuration, not tool input.
- Generate environment-variable placeholders only.
- Never write user-entered secret values into the ZIP.
- Never include credentials in logs or manifests.
- Tools must remain unchanged when auth configuration changes.

### 18.2 Supported first milestone

- API key in header.
- API key in query.
- HTTP bearer token.
- HTTP basic auth using environment variables.
- OAuth2 bearer-token injection when a token is already available.

### 18.3 Deferred

- OAuth browser flows.
- refresh token storage.
- token exchange.
- mTLS.
- signed request schemes.
- cloud-provider workload identity.

### 18.4 Generated environment variables

```dotenv
API_BASE_URL=https://api.example.com
API_BEARER_TOKEN=
API_KEY=
API_BASIC_USERNAME=
API_BASIC_PASSWORD=
```

Use deterministic names derived from OpenAPI security-scheme IDs.

### 18.5 Request option builder

```ts
export function createRequestOptions(): RequestInit {
  const headers = new Headers()

  if (env.API_BEARER_TOKEN) {
    headers.set(
      'authorization',
      `Bearer ${env.API_BEARER_TOKEN}`,
    )
  }

  if (env.API_KEY) {
    headers.set('x-api-key', env.API_KEY)
  }

  return { headers }
}
```

When Orval-generated handlers accept `RequestInit`, pass this builder result into every handler.

---

## 19. MCP operation filtering

Large specifications should not expose hundreds of tools by default.

### 19.1 Filters

Support:

- include tags;
- exclude tags;
- include operation IDs;
- exclude operation IDs;
- include methods;
- include deprecated;
- include `x-internal`;
- read-only operations only.

### 19.2 Safety limit

Add configurable limits:

```ts
export interface McpLimits {
  readonly maxOperations: number
  readonly maxSchemaDepth: number
  readonly maxGeneratedFiles: number
  readonly maxGeneratedBytes: number
}
```

Suggested product behavior:

- warn after 50 tools;
- require explicit user acknowledgement after 100 tools;
- reject beyond the configured server limit;
- suggest tag-based MCP presets.

### 19.3 Presets

Allow users to generate focused servers:

```text
payments-readonly
subscriptions
customers
admin
webhooks-management
```

Presets are stored as generation options, not as modified OpenAPI documents.

---

## 20. Next.js API routes

All routes must use:

```ts
export const runtime = 'nodejs'
```

Do not run converter or generator packages in the Edge runtime.

### 20.1 OpenAPI → Postman

```text
POST /api/v1/convert/openapi-to-postman
```

Request:

```ts
interface OpenApiToPostmanRequest {
  readonly input: {
    readonly filename?: string
    readonly content: string
  }
  readonly options?: OpenApiToPostmanOptions
}
```

Response:

```ts
interface OpenApiToPostmanResponse {
  readonly collection: Record<string, unknown>
  readonly manifest: ArtifactManifest
  readonly diagnostics: readonly Diagnostic[]
}
```

Allow `download=true` to return the JSON file with attachment headers, or keep download as a separate client-side serialization step.

### 20.2 Postman → OpenAPI

```text
POST /api/v1/convert/postman-to-openapi
```

Response:

```ts
interface PostmanToOpenApiResponse {
  readonly openapi: Record<string, unknown>
  readonly outputFormat: 'json' | 'yaml'
  readonly serialized: string
  readonly manifest: ArtifactManifest
  readonly diagnostics: readonly Diagnostic[]
}
```

### 20.3 OpenAPI → MCP

```text
POST /api/v1/generate/mcp
```

Request:

```ts
interface GenerateMcpRequest {
  readonly input: {
    readonly filename?: string
    readonly content: string
  }
  readonly options: McpGenerationOptions
}
```

Response:

- `application/zip`;
- filename from sanitized package name;
- manifest summary in response headers where practical;
- complete manifest inside ZIP.

### 20.4 Error response

```ts
interface ApiErrorResponse {
  readonly error: {
    readonly code: string
    readonly message: string
    readonly requestId: string
    readonly diagnostics?: readonly Diagnostic[]
  }
}
```

Suggested status mapping:

| Error | HTTP |
|---|---:|
| malformed body | 400 |
| unsupported input | 400 |
| validation failure | 422 |
| unsupported conversion | 422 |
| size/tool limit exceeded | 413 |
| rate limit | 429 |
| generation timeout | 504 |
| internal generator failure | 500 |

### 20.5 Route-handler responsibilities

Route handlers may:

- authenticate;
- rate limit;
- decode the request;
- invoke Effect programs;
- map errors;
- stream/download results.

Route handlers must not contain conversion or generation logic.

---

## 21. Fumadocs integration

Scalar is deferred. Fumadocs remains the documentation engine for the product and generated docs.

### 21.1 Product documentation pages

Add:

```text
/docs/generators/postman
/docs/generators/mcp
/docs/generators/mcp/zod
/docs/generators/mcp/valibot
/docs/generators/mcp/authentication
/docs/generators/mcp/transports
/docs/generators/mcp/compatibility
```

### 21.2 Generated MCP README

Every generated MCP project includes a README containing:

- API title and version;
- included operation count;
- schema library;
- transport;
- install instructions;
- build/start commands;
- required environment variables;
- authentication notes;
- host configuration examples;
- compatibility warnings;
- generation provenance;
- regeneration command or Spec Emit project link when available.

### 21.3 Existing docs generation

Postman-imported OpenAPI should enter the existing Fumadocs pipeline without a separate docs implementation.

---

## 22. UI implementation in `components`

### 22.1 Shared components

Add reusable components:

```text
SpecificationFormatBadge
GenerationTargetCard
ConversionOptionsForm
McpGenerationOptionsForm
McpOperationSelector
McpAuthenticationForm
CompatibilityReport
DiagnosticTable
ArtifactManifestSummary
GenerationProgress
DownloadArtifactButton
```

### 22.2 User flow

```text
Upload or select demo
  ↓
Detect OpenAPI or Postman
  ↓
Show contract summary
  ↓
Choose output
  ├─ SDK and docs
  ├─ Postman
  └─ MCP
  ↓
Configure output
  ↓
Review included operations and warnings
  ↓
Generate
  ↓
Download artifact
```

### 22.3 OpenAPI input actions

For OpenAPI:

- Generate SDK and docs.
- Export Postman Collection.
- Generate MCP server.

Do not show Scalar.

### 22.4 Postman input actions

For Postman:

- Convert to OpenAPI.
- Convert and generate SDK/docs.
- Convert and generate MCP.
- Download canonical OpenAPI.

The UI should make the intermediate Postman → OpenAPI conversion visible.

### 22.5 MCP options UI

Fields:

- package name;
- server name;
- schema library: Zod or Valibot;
- transport: stdio initially;
- base URL source;
- include/exclude tags;
- operation selection;
- read-only only;
- include deprecated;
- authentication scheme/environment mapping;
- include Dockerfile;
- include source OpenAPI.

Show the final tool count before generation.

---

## 23. Storage, caching, and reproducibility

### 23.1 Cache key

```text
sha256(
  canonicalOpenApiJson
  + normalizedGenerationOptions
  + generatorVersion
  + templateVersion
  + dependencyVersionMap
)
```

### 23.2 MVP behavior

- Generate synchronously in a Node route.
- Use an OS temporary directory.
- Return output directly.
- Delete temporary files in an Effect finalizer.

### 23.3 Persistent behavior

When persistent projects/artifacts are enabled:

- store original upload in object storage;
- store canonical OpenAPI separately;
- store generated ZIP/JSON artifact;
- store manifest and diagnostics in Postgres;
- deduplicate by cache key;
- expire anonymous artifacts;
- keep authenticated project artifacts according to project retention rules.

### 23.4 Suggested persistence model

```ts
interface GenerationRecord {
  readonly id: string
  readonly projectId?: string
  readonly userId?: string

  readonly inputArtifactId: string
  readonly canonicalSpecArtifactId: string
  readonly outputArtifactId?: string

  readonly type:
    | 'openapi-to-postman'
    | 'postman-to-openapi'
    | 'openapi-to-mcp'

  readonly status:
    | 'queued'
    | 'running'
    | 'succeeded'
    | 'failed'

  readonly cacheKey: string
  readonly options: Record<string, unknown>
  readonly manifest?: ArtifactManifest
  readonly diagnostics?: readonly Diagnostic[]
}
```

Do not make persistence a prerequisite for the first synchronous implementation.

---

## 24. Security requirements

### 24.1 Input limits

Enforce configurable limits before parsing:

- maximum upload bytes;
- maximum JSON/YAML nesting;
- maximum OpenAPI paths;
- maximum operations;
- maximum schemas;
- maximum `$ref` depth;
- maximum generated files;
- maximum generated archive size.

### 24.2 SSRF prevention

- Reject remote source URLs initially.
- Reject remote `$ref` URLs initially.
- Do not follow redirects.
- Later remote fetching must use a dedicated fetch service with allowlists, DNS/IP checks, redirect checks, size limits, and timeouts.

### 24.3 Generated code safety

- Sanitize package names and filenames.
- Escape all OpenAPI descriptions inserted into TypeScript or Markdown.
- Never evaluate vendor-extension strings as JavaScript.
- Never use `eval`, `new Function`, or dynamic template execution.
- Do not execute generated MCP code during generation.
- Typecheck and test it in an isolated process or worker with no network access.
- Build shell commands only from fixed internal arguments.
- Do not pass user strings as shell flags.

### 24.4 Secret handling

- Never store secret values in manifests.
- Never place secret values in generated `.env.example`.
- Redact authorization headers from logs.
- Keep authentication values out of MCP tool schemas.
- Generated servers read secrets only at runtime.

### 24.5 Postman-specific safety

- Do not execute scripts.
- Do not resolve local file paths in multipart bodies.
- Treat collection descriptions and examples as untrusted text.
- Limit recursive folder traversal.
- Reject prototype-pollution keys when merging objects.

---

## 25. Performance requirements

### 25.1 Parse once

A single request that generates multiple artifacts must share one `CanonicalOpenApi`.

### 25.2 Avoid eager dereferencing

Prefer bundling and pointer-aware traversal. Full dereferencing can dramatically increase memory usage for recursive or reused schemas.

### 25.3 Bound concurrency

- Limit concurrent generation jobs per process.
- Limit Orval generation concurrency.
- Avoid formatting hundreds of files in parallel without a bound.
- Use a process-wide semaphore.

### 25.4 Cache deterministic output

Use the cache key before invoking Orval.

### 25.5 Timeouts

Apply separate timeouts:

```text
parse timeout
conversion timeout
Orval timeout
format timeout
typecheck timeout
archive timeout
overall request timeout
```

Timeouts must return phase-specific diagnostics.

### 25.6 Large specifications

When a specification exceeds synchronous limits:

- require operation filtering;
- or route the same Effect program to a background worker;
- do not create a separate implementation for workers.

---

## 26. Observability

### 26.1 Effect spans

Add spans:

```text
spec.parse
spec.validate
spec.normalize
postman.export
postman.import
mcp.extract_operations
mcp.orval.generate
mcp.schemas.generate
mcp.templates.render
mcp.typecheck
mcp.archive
```

### 26.2 Metrics

Track:

```text
specemit_generation_total
specemit_generation_failed_total
specemit_generation_duration_ms
specemit_input_bytes
specemit_operation_count
specemit_generated_file_count
specemit_generated_bytes
specemit_cache_hit_total
specemit_diagnostics_total
specemit_mcp_tool_count
```

Dimensions:

- generation type;
- source format;
- OpenAPI version;
- schema library;
- transport;
- success/failure;
- error phase.

Do not put API titles, paths, descriptions, secrets, or full URLs into metric labels.

### 26.3 Logging

Log:

- request ID;
- project/user ID where applicable;
- hashes;
- counts;
- duration;
- error code;
- generator/package versions.

Do not log uploaded documents or generated source by default.

---

## 27. Testing strategy

### 27.1 Unit tests

#### `spec-core`

- format detection;
- JSON/YAML parsing;
- version detection;
- operation ID generation;
- operation filtering;
- tool-name sanitization;
- security extraction;
- response selection;
- hashing;
- diagnostics.

#### `spec-converters`

- upstream option mapping;
- callback-to-Effect adapter;
- error mapping;
- output filename generation;
- manifest generation.

#### `mcp-generator`

- operation IR;
- annotation mapping;
- Zod server registration rendering;
- Valibot schema rendering;
- auth environment mapping;
- package manifest rendering;
- Orval output discovery.

### 27.2 Fixture corpus

Create a shared fixture package containing:

- OpenAPI 3.0 Petstore;
- OpenAPI 3.1 Petstore;
- OpenAI OpenAPI 3.1;
- a large Microsoft/Cloud API fixture;
- KSA payment-provider fixtures;
- recursive schemas;
- external refs;
- multipart uploads;
- form-urlencoded bodies;
- binary bodies;
- callbacks and webhooks;
- multiple servers;
- API-key, bearer, basic, and OAuth security;
- missing and duplicate operation IDs;
- duplicate parameter names across locations;
- `oneOf`, `anyOf`, `allOf`, nullable, enums, discriminators;
- no-content responses;
- multiple success responses;
- Postman nested folders;
- Postman variables;
- Postman inherited auth;
- Postman scripts;
- Postman saved examples;
- repeated requests for the same path and method.

### 27.3 Golden tests

Store normalized expected outputs for:

- OpenAPI → Postman;
- Postman → canonical OpenAPI;
- MCP Zod project;
- MCP Valibot project;
- manifests;
- compatibility reports.

Golden updates must be intentional and reviewed.

### 27.4 Semantic round-trip tests

Do not assert byte equality for:

```text
OpenAPI → Postman → OpenAPI
```

Compare:

- path and method set;
- operation count;
- parameter locations and names;
- request media types;
- response status codes;
- supported authentication schemes;
- examples where representable.

### 27.5 Generated-project compile tests

For every MCP backend:

1. generate project;
2. install or link pinned workspace dependencies;
3. run TypeScript typecheck;
4. run Vitest;
5. start an in-memory MCP server;
6. list tools;
7. call representative tools with a mocked fetch implementation;
8. verify validation rejects invalid arguments;
9. verify secrets are not listed in tool schemas.

### 27.6 MCP protocol tests

Test:

- `tools/list`;
- `tools/call`;
- structured output validation;
- error responses;
- no-parameter operations;
- read-only annotations;
- destructive annotations;
- stdio startup;
- Streamable HTTP when added.

### 27.7 Security tests

- oversized payload;
- deep nesting;
- recursive refs;
- remote refs;
- `__proto__` keys;
- malicious package name;
- malicious description containing quotes/template literals;
- path traversal filename;
- Postman scripts;
- secret redaction;
- archive path traversal;
- generation timeout.

### 27.8 Performance tests

Benchmark:

- small: 10 operations;
- medium: 100 operations;
- large: 500 operations;
- schema-heavy;
- example-heavy;
- Postman nested collection.

Record CPU time, wall time, peak memory, output bytes, and file count.

---

## 28. Turborepo tasks and CI

### 28.1 Package scripts

Each generator package should expose:

```json
{
  "scripts": {
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:unit": "vitest run src",
    "test:integration": "vitest run test/integration",
    "test:golden": "vitest run test/golden",
    "test:generated": "vitest run test/generated",
    "fixtures:update": "tsx scripts/update-fixtures.ts"
  }
}
```

### 28.2 Turbo tasks

```json
{
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "typecheck": {
      "dependsOn": ["^build"]
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    },
    "test:golden": {
      "dependsOn": ["^build"],
      "cache": true
    },
    "test:generated": {
      "dependsOn": ["^build"],
      "cache": false
    }
  }
}
```

Generated-project tests may be uncached when they use isolated temporary workspaces.

### 28.3 CI gates

A pull request must pass:

- lint/format;
- typecheck;
- unit tests;
- integration tests;
- golden tests;
- generated Zod project compile;
- generated Valibot project compile;
- Next.js build;
- dependency/license check;
- fixture manifest consistency.

Run large performance fixtures on scheduled CI or a dedicated benchmark workflow.

---

## 29. Delivery milestones

## Milestone 0 — Shared foundation

### Tasks

- [ ] Create `packages/generator-core`.
- [ ] Extract temporary workspace, hashing, archive, manifest, and diagnostics infrastructure from `sdk-generator` where applicable.
- [ ] Create `packages/spec-core`.
- [ ] Implement input detection and parsing.
- [ ] Implement canonical OpenAPI model.
- [ ] Implement safe reference policy.
- [ ] Implement deterministic operation IDs.
- [ ] Implement operation and security extraction.
- [ ] Add fixture package.
- [ ] Add stable diagnostic codes.
- [ ] Add unit and golden test harnesses.

### Acceptance criteria

- Existing SDK generation still works.
- One canonical OpenAPI object can be consumed by SDK and new pipelines.
- Temporary workspaces are always cleaned.
- Input hashes and manifests are deterministic.
- No remote reference is fetched by default.

---

## Milestone 1 — OpenAPI → Postman

### Tasks

- [ ] Create `packages/spec-converters`.
- [ ] Add `openapi-to-postmanv2`.
- [ ] Implement callback-to-Effect adapter.
- [ ] Implement curated conversion options.
- [ ] Validate and normalize collection output.
- [ ] Generate manifest and diagnostics.
- [ ] Add API route.
- [ ] Add UI output option and options form.
- [ ] Add Fumadocs page.
- [ ] Add fixtures and golden outputs.

### Acceptance criteria

- OpenAPI 3.0 and 3.1 fixtures produce importable Postman collections.
- Unsupported constructs appear in diagnostics.
- Same input/options produce the same output hash.
- Route runs only in Node runtime.
- UI downloads `<api-name>.postman_collection.json`.

---

## Milestone 2 — Postman → OpenAPI

### Tasks

- [ ] Add `@scalar/postman-to-openapi`.
- [ ] Implement Postman detection.
- [ ] Implement conversion adapter.
- [ ] Validate generated OpenAPI.
- [ ] Normalize to canonical OpenAPI 3.1.
- [ ] Add inference and dropped-feature diagnostics.
- [ ] Add JSON/YAML serialization.
- [ ] Add API route.
- [ ] Add Postman upload flow.
- [ ] Connect output to existing SDK/Fumadocs generation.
- [ ] Add round-trip semantic tests.

### Acceptance criteria

- Nested Postman fixtures convert successfully.
- Scripts and unresolved variables are reported.
- Result flows into SDK and docs generation.
- Result can immediately flow into MCP generation.
- JSON and YAML serialize from the same canonical object.

---

## Milestone 3 — MCP Zod with Orval

### Tasks

- [ ] Create `packages/mcp-generator`.
- [ ] Create `packages/mcp-generator-templates`.
- [ ] Implement MCP generation options.
- [ ] Implement operation filtering.
- [ ] Implement `McpOperationIR`.
- [ ] Add exact pinned Orval dependency.
- [ ] Invoke Orval programmatically in `single` MCP mode.
- [ ] Retain generated handlers, HTTP client, HTTP models, and Zod schemas.
- [ ] Replace Orval server scaffold with Spec Emit MCP v2 templates.
- [ ] Generate stdio transport.
- [ ] Generate auth environment configuration.
- [ ] Generate README, package manifest, and Spec Emit manifest.
- [ ] Typecheck generated project.
- [ ] Smoke-test `tools/list` and `tools/call`.
- [ ] ZIP artifact.
- [ ] Add API route.
- [ ] Add MCP configuration UI.
- [ ] Add Fumadocs MCP/Zod pages.

### Acceptance criteria

- One selected OpenAPI operation becomes one MCP tool.
- Generated server uses official MCP v2 packages.
- Generated project uses Zod v4 and compiles.
- Input validation rejects invalid tool calls.
- API credentials do not appear in tool arguments.
- Read-only and destructive hints are mapped.
- Generated project runs over stdio.
- Orval's generated server file is not shipped.

---

## Milestone 4 — MCP Valibot

### Tasks

- [ ] Implement `SchemaEmitter` abstraction.
- [ ] Implement Valibot schema emitter.
- [ ] Add `valibot` and `@valibot/to-json-schema` generated dependencies.
- [ ] Generate full input envelope schemas.
- [ ] Generate output schemas.
- [ ] Wrap schemas with `toStandardJsonSchema`.
- [ ] Reuse Orval handlers and HTTP client.
- [ ] Add unsupported-keyword fallbacks and diagnostics.
- [ ] Add Valibot generated-project typecheck.
- [ ] Add equivalent MCP protocol tests.
- [ ] Add UI schema-library selection.
- [ ] Add Fumadocs Valibot page.

### Acceptance criteria

- Generated Valibot project has no Zod dependency.
- It exposes the same tools as the Zod artifact for the same options.
- It rejects invalid arguments before handlers execute.
- It advertises valid JSON schemas through MCP.
- Unsupported constructs produce deterministic warnings.
- Generated project compiles and passes protocol smoke tests.

---

## Milestone 5 — Streamable HTTP

### Tasks

- [ ] Extract shared `createServer()` factory.
- [ ] Add official MCP HTTP/Hono middleware.
- [ ] Generate Streamable HTTP entrypoint.
- [ ] Add host-header validation.
- [ ] Add stateless/stateful configuration decision.
- [ ] Add health endpoint outside MCP route.
- [ ] Add Dockerfile variant.
- [ ] Add HTTP protocol tests.
- [ ] Update UI and docs.

### Acceptance criteria

- The same tools and schemas run over stdio and Streamable HTTP.
- HTTP transport does not duplicate tool registration.
- Host validation and request-size limits are enabled.
- Generated Docker image starts successfully.
- Auth secrets remain runtime-only.

---

## Milestone 6 — Hardening and persistence

### Tasks

- [ ] Add generation cache.
- [ ] Add object-storage adapter.
- [ ] Add generation database records.
- [ ] Add authenticated project artifact history.
- [ ] Add background worker using the same Effect services for oversized jobs.
- [ ] Add rate limits.
- [ ] Add full observability dashboards.
- [ ] Add scheduled dependency upgrade fixtures.
- [ ] Add Postman `syncCollection` as a separate feature.

### Acceptance criteria

- Duplicate generation requests return cached artifacts.
- Background and synchronous outputs are byte-identical for the same cache key.
- Artifacts preserve source provenance and dependency versions.
- Failed jobs expose safe diagnostics without leaking source documents.

---

## 30. Risk register

| Risk | Mitigation |
|---|---|
| Orval generated structure changes | Exact pin, single adapter, snapshots, generated compile tests |
| Orval server targets an older MCP SDK | Discard generated server scaffold; own MCP v2 templates |
| Valibot coverage differs from Zod | Shared IR, fixture matrix, fallback diagnostics |
| Postman loses OpenAPI schema detail | Compatibility report; canonical OpenAPI remains source of truth |
| Postman import infers incomplete schemas | Mark inference in manifest and UI |
| Huge OpenAPI causes memory/time issues | Limits, filtering, no eager dereference, cache, worker path |
| External refs create SSRF | Disabled by default; dedicated fetch service later |
| Tool count overwhelms MCP clients/models | Filters, presets, limits, read-only mode |
| Auth accidentally becomes tool input | Separate auth layer and security tests |
| Generated code contains unsafe text | Escaping, sanitization, no executable extensions |
| Serverless temp filesystem is ephemeral | Use OS temp only during request; stream/store result before cleanup |
| Converter dependency becomes unmaintained | Adapter boundary and golden fixture corpus |
| Round-trip tests fail due to representation differences | Compare semantics rather than byte equality |

---

## 31. Definition of done

The complete feature is done when:

- OpenAPI 3.0 and 3.1 can be exported to valid Postman collections.
- Postman collections can be converted to validated canonical OpenAPI 3.1.
- Postman-converted OpenAPI can generate existing SDKs and Fumadocs docs.
- OpenAPI can generate MCP source projects with Zod.
- OpenAPI can generate MCP source projects with Valibot.
- Every selected operation is represented by one deterministic tool.
- Generated MCP servers use official MCP v2 packages.
- stdio-generated servers compile and pass protocol tests.
- Streamable HTTP is available from the same server factory in its milestone.
- Auth is environment-driven and excluded from tool arguments.
- Compatibility reports expose inferred, unsupported, and dropped content.
- Every artifact includes a reproducible manifest.
- All Node-only work is outside React client bundles and Edge routes.
- Golden fixtures, generated-project typechecks, security tests, and Next.js build pass in CI.
- Scalar remains absent from the implementation and UI.

---

## 32. Recommended implementation order

Execute in this order:

```text
generator-core
  ↓
spec-core and canonical OpenAPI
  ↓
OpenAPI → Postman
  ↓
Postman → OpenAPI
  ↓
MCP operation IR and filtering
  ↓
Orval Zod generation
  ↓
Spec Emit MCP v2 scaffold
  ↓
Valibot backend
  ↓
UI and Fumadocs completion
  ↓
Streamable HTTP
  ↓
Caching/persistence/hardening
```

Do not implement the Valibot path by editing generated Zod source with string replacements. Do not expose Orval directly to the Next.js route. Do not introduce Scalar rendering in this scope.

The most important architectural result is a stable, package-independent pipeline:

```text
unknown input
  → detected source
  → canonical OpenAPI
  → operation IR
  → artifact backend
```

That pipeline becomes the foundation for future generators without forcing SDK, docs, Postman, MCP, and any later Scalar integration to maintain separate interpretations of the same API contract.

------
[$openspec-propose](<repo>/.codex/skills/openspec-propose/SKILL.md) [spec-emit-openapi-postman-mcp-implementation-plan.md](<repo>/spec-emit-openapi-postman-mcp-implementation-plan.md) 

Please note that:
- the plan didn't consider current codebase, since all plan was outside here, so you need to replace general implementation that doesn't match with codebase to respect current codebase
- effect is the core, and all new functionality should leverage effect capabilities
- nextjs is the api routes
- please revise the proposed structure since again it's didn't consider current codebase, so no need for creating new packages, [sdk-generator](packages/sdk-generator/) should contains all new functionalities
- the same for apps, only one app that should contains all

**One important thing to note**:
I've a plan later on to derive all fumadocs Mds from a cms like payload, sonicjs, contentlayer, ...whatever.
so the goal is, I've a generated operations mapping with resources and all existing features. all derived from that one, so later on when i update this it should reflect to the MDs format

if we added tiptap, liveblocks. we can update this one and it should be synced with all.
if we've a script to sync the 