# OpenAPI SDK Generator

`@specemit/sdk-generator` converts an OpenAPI 2 or OpenAPI 3 document into a
framework-neutral SDK. It parses the API contract, generates typed models and
request methods, adds the client runtime, validates the generated artifact
set, and optionally writes the result to disk.

The public API is intentionally small:

- `createClient(config)` runs SDK generation and returns `Promise<Client[]>`.
- `defineConfig(config)` provides a typed configuration helper.

The package is currently private and is consumed as a Bun workspace package in
this repository.

## What it generates

Depending on configuration, the generated SDK can contain:

- TypeScript models, enums, operation request/response types, and a type tree.
- Fetch, Axios, Angular, Node.js, or XHR client integrations.
- Resource modules or service classes for OpenAPI operations.
- The SDK runtime, including request handling, errors, API configuration, and
  cancelable promises.
- JSON or form-oriented schemas.
- Package metadata and optional generated tests.
- Markdown documentation and a generated documentation file tree.
- JavaScript files and TypeScript declarations when JavaScript output is
  requested.

Generated SDK code does not import Effect. Effect is an internal dependency
used only to orchestrate the generation process.

## Installation

### From this repository

Install the workspace dependencies from the repository root:

```sh
bun install
```

Add the package to another workspace application with a workspace dependency:

```json
{
  "dependencies": {
    "@specemit/sdk-generator": "workspace:*"
  }
}
```

Then run `bun install` again if the application did not already depend on the
package.

Because the package is marked `private`, it is not currently installable from a
public npm registry. An external application must first consume a published
build or vendor the package through an approved distribution workflow.

## Getting started

Create a small script such as `scripts/generate-sdk.ts`:

```ts
import { createClient, defineConfig } from '@specemit/sdk-generator'

const config = defineConfig({
  input: './openapi.yaml',
  output: './generated/sdk',
  client: 'fetch',
})

const [client] = await createClient(config)

if (!client) {
  throw new Error('No SDK client was generated')
}

console.log(`Generated ${client.generatedArtifacts?.length ?? 0} artifacts`)
console.log(`Models: ${client.models.length}`)
console.log(`Services: ${client.services.length}`)
```

Run it with Bun:

```sh
bun scripts/generate-sdk.ts
```

The `input` may be a local OpenAPI JSON/YAML path, a resolvable OpenAPI
location, or an inline OpenAPI object. The `output` directory must be provided
and is resolved from the current working directory.

## Configuration

A fuller configuration can be written directly in the script or loaded through
the package's configuration support:

```ts
import { createClient, defineConfig } from '@specemit/sdk-generator'

const config = defineConfig({
  input: './openapi.json',
  output: {
    path: './generated/example-sdk',
    format: false,
    lint: false,
  },
  client: 'fetch',
  outputLanguage: 'typescript',
  includeTests: false,
  package: {
    name: '@example/api-client',
    version: '0.1.0',
    private: true,
  },
  schemas: {
    export: true,
    type: 'json',
  },
  services: {
    export: true,
    asClass: false,
    operationId: true,
    filter: '^GET /api/',
  },
  types: {
    export: true,
    enums: 'typescript',
    dates: false,
    tree: true,
  },
})

await createClient(config)
```

### Common options

| Option              | Purpose                                                                                                  | Default            |
| ------------------- | -------------------------------------------------------------------------------------------------------- | ------------------ |
| `input`             | OpenAPI file/location or inline OpenAPI object                                                           | Required           |
| `output`            | Output directory, or options containing `path`                                                           | Required           |
| `client`            | `fetch`, `axios`, `angular`, `node`, or `xhr`                                                            | `fetch`            |
| `outputLanguage`    | `typescript` or `javascript`                                                                             | `typescript`       |
| `package`           | Generated `package.json` metadata, or `false` to disable it                                              | Enabled            |
| `package.structure` | Arrange the SDK as a monorepo package: source in `src/`, pages in `references/sdk/`, exports from source | Flat layout        |
| `exportCore`        | Generate the SDK runtime files                                                                           | `true`             |
| `includeTests`      | Include generated test artifacts                                                                         | `false`            |
| `schemas`           | Enable schemas and select `json` or `form` output                                                        | Enabled, `json`    |
| `services`          | Control operation functions/classes and filtering                                                        | Enabled, functions |
| `types`             | Control models, enums, dates, naming, and the type tree                                                  | Enabled            |
| `dryRun`            | Build and validate artifacts without writing files                                                       | `false`            |
| `debug`             | Enable generator diagnostics                                                                             | `false`            |

Endpoint filters use the string `{method} {path}`. For example,
`^POST /users$` selects only `POST /users`.

### Service functions versus service classes

Services are generated as tree-shakeable operation functions by default:

```ts
services: {
  asClass: false,
}
```

To group operations into classes, enable `asClass` and optionally filter or
rename the generated classes:

```ts
services: {
  asClass: true,
  include: 'Users|Orders',
  name: '{{name}}Api',
}
```

The class-oriented mode is useful when the generated SDK should expose a
resource/service object model. Function-oriented mode generally produces a
smaller tree-shakeable SDK.

## Generated output

A typical output directory contains a subset of the following files, depending
on the selected options and the OpenAPI document:

```text
generated/sdk/
├── index.ts
├── client.ts
├── resources/
├── types/
│   ├── shared.ts
│   └── tree.ts
├── core/
├── schemas.ts
├── docs/
└── package.json
```

The exact artifact paths are part of the generator output contract and are
checked by fixture-backed tests. The returned `Client` also contains generation
metadata that is useful for previews and API responses:

```ts
const [client] = await createClient(config)

client.models // parsed OpenAPI models
client.services // parsed operations grouped by service
client.generatedArtifacts // generated content, paths, kinds, and languages
client.generatedFileTree // simplified generated file entries
client.exportValidation // required artifact/export validation result
client.issues // warnings and non-blocking issues
```

With `dryRun: true`, artifacts and validation metadata are still produced, but
files are not written to disk.

## High-level architecture

```mermaid
flowchart LR
  User["Consumer\ncreateClient(config)"] --> Public["Public API\nsrc/index.ts"]
  Public --> Config["Config normalization\ndefaults + validation"]
  Config --> Runtime["Effect runtime\nGeneratorService"]

  Runtime --> Input["OpenAPI input\nload + bundle refs"]
  Input --> Parser["OpenAPI parser\nv2 / v3"]
  Parser --> Model["Internal Client model\nmodels + services + issues"]

  Model --> Artifacts["Artifact generation"]
  Artifacts --> Source["SDK source generators\ntypes, services, resources"]
  Artifacts --> Compiler["TypeScript compiler facade\nAST nodes + printer"]
  Artifacts --> Templates["Template pack\ncore runtime files"]
  Artifacts --> Docs["Docs, metadata, tests"]

  Source --> Manifest["Artifact manifest\npaths + content + metadata"]
  Compiler --> Manifest
  Templates --> Manifest
  Docs --> Manifest

  Manifest --> Validate["Validation\nsyntax, modules, exports"]
  Validate --> Writer["Artifact writer\nfilesystem / dry run"]
  Writer --> Output["Generated SDK"]
  Writer --> Processor["Optional formatter / linter"]
```

### Where the compiler fits

The compiler layer is not a separate SDK compiler command. It is a small
TypeScript AST facade used while generating source files:

```text
OpenAPI model
  → generator functions
  → TypeScript AST nodes
  → TypeScript printer
  → generated .ts source
```

It is used primarily for generated types, service functions/classes, imports,
exports, request expressions, response transformers, schemas, and barrel index
files. The TypeScript API is also used after generation to validate generated
modules and to transpile TypeScript artifacts into JavaScript and declarations.

The compiler facade is documented in more detail in
[`ARCHITECTURE.md`](./ARCHITECTURE.md). The Effect orchestration boundary is
documented in
[`src/generator/effect-core/README.md`](./src/generator/effect-core/README.md).

## Errors and diagnostics

Configuration, input, parsing, artifact, and writing failures are surfaced as
errors. Blocking generation issues use `GenerationIssuesError`:

```ts
import { createClient } from '@specemit/sdk-generator'
import { GenerationIssuesError } from '@specemit/sdk-generator/types/issues'

try {
  await createClient({
    input: './openapi.yaml',
    output: './generated/sdk',
  })
} catch (error) {
  if (error instanceof GenerationIssuesError) {
    for (const issue of error.issues) {
      console.error(`[${issue.code}] ${issue.message}`)
    }
  }

  throw error
}
```

An issue includes a code, severity, blocking flag, message, and optional source
location such as an operation ID, schema name, OpenAPI pointer, or generated
artifact path.

If generation fails after a previous run, inspect the reported issue before
using the output directory. The writer cleans up invalid partial output for
blocking generation failures.

## Supported clients and output languages

The supported client names are:

- `fetch`
- `axios`
- `angular`
- `node`
- `xhr`

The generator emits TypeScript by default. With `outputLanguage: 'javascript'`,
source artifacts are transpiled to JavaScript and declaration artifacts are
created for publishable source files.

## Development and verification

Run package checks from the repository root:

```sh
bun run --filter @specemit/sdk-generator check
```

Useful targeted commands are:

```sh
bun test packages/sdk-generator
bun test packages/sdk-generator/src/openapi
bun test packages/sdk-generator/src/generator/generate
bun test packages/sdk-generator/src/generator/effect-core
bun test packages/sdk-generator/test/parity/parity.spec.ts
```

The package uses OpenAPI fixtures and parity tests to protect generated paths,
content, artifact metadata, documentation, and file-tree behavior. When
changing parser or generator behavior, update or add a focused fixture-backed
test rather than relying only on a generated sample.

## Repository references

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — package-wide module and dependency map.
- [`src/generator/effect-core/README.md`](./src/generator/effect-core/README.md) — Effect runtime services, policies, errors, and testing rules.
- [`packages/sdk-generator-templates`](../sdk-generator-templates) — TypeScript runtime template package.
- [`apps/docs/server/api/sdk-generate-utils.ts`](../../apps/docs/server/api/sdk-generate-utils.ts) — API route request normalization and output-path safety.
