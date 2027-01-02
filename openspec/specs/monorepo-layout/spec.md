# monorepo-layout Specification

## Purpose

Defines the output structure Specemit uses inside a monorepo, where the SDK and the MCP server are ordinary workspace packages.

## Requirements

### Requirement: Layout option

The configuration file SHALL accept `layout: "monorepo"`. In this layout `out` is the SDK package folder, `mcp.out` is the MCP package folder and `mcp.packageName` is the MCP package name. Every command that reads or writes output SHALL use the configured layout. Without the option, output SHALL stay as it is today.

#### Scenario: Generate uses the layout

- **WHEN** the configuration sets the layout and `specemit generate` is run
- **THEN** the SDK package and the MCP package are written to their configured folders

#### Scenario: No layout set

- **WHEN** the configuration does not set `layout`
- **THEN** generated files, folders and the manifest are byte-identical to those of the previous release

#### Scenario: Option without the layout

- **WHEN** `mcp.out` or `mcp.packageName` is set without the monorepo layout, or the two package folders are the same or one contains the other
- **THEN** the CLI names the key and exits with code 2

#### Scenario: MCP settings are missing

- **WHEN** `mcp` is generated in the layout without `mcp.out` or `mcp.packageName`
- **THEN** the CLI names the missing key, writes nothing and exits with code 2

### Requirement: SDK package structure

In the monorepo layout the SDK package folder SHALL hold `package.json`, `tsconfig.json`, `README.md` and the manifest at its root, all SDK source under `src/`, and every other selected target except `mcp` under `references/`, each in a folder with the target's name. The SDK's own Markdown pages SHALL be under `references/sdk/`.

#### Scenario: SDK with docs and OpenAPI

- **WHEN** `sdk`, `docs` and `openapi` are generated into `packages/petstore`
- **THEN** the client is at `packages/petstore/src/index.ts`, the docs pages are under `packages/petstore/references/docs/` and the specification is under `packages/petstore/references/openapi/`

#### Scenario: Links in the README

- **WHEN** the SDK's README or Markdown pages link to each other
- **THEN** every link resolves in this structure

#### Scenario: Examples use the package

- **WHEN** the README, a Markdown page or a page under `references/docs/` of `@specemit/petstore` shows an import
- **THEN** it imports from `@specemit/petstore`

#### Scenario: Reference pages appear once

- **WHEN** both `sdk` and `docs` are generated
- **THEN** the API reference pages are only under `references/docs/`

#### Scenario: Scalar is not a package

- **WHEN** `scalar` is generated
- **THEN** `references/scalar/` has no `package.json` and `specemit preview` shows it

### Requirement: SDK package is used from source

The SDK package SHALL be private and export its source, TypeScript by default or JavaScript when configured, without a build. It SHALL export the entry point and the resource, client and core modules that the MCP package needs.

#### Scenario: App import

- **WHEN** an app in the workspace imports `@specemit/petstore`
- **THEN** it type-checks and bundles without a build of the SDK package

#### Scenario: App with stricter rules

- **WHEN** the app turns on TypeScript rules that the SDK source does not follow, such as `noUnusedLocals` or `erasableSyntaxOnly`
- **THEN** the app has no errors from SDK files, and a wrong argument in the app's own call is still an error

#### Scenario: Verification still checks the SDK

- **WHEN** the SDK is generated with `--verify` and its source has a type error
- **THEN** the error is reported

### Requirement: MCP package uses the SDK package

In the monorepo layout the MCP project SHALL be its own private package that depends on the SDK package and imports it, and SHALL NOT contain a copy of the SDK. The dependency SHALL be `workspace:*` for pnpm, Bun and Yarn 2 or later, and `*` for npm and Yarn 1. Its tool definitions SHALL be under `src/tools/`. Where an operation's MCP input or behavior differs from the SDK method, only the affected resource SHALL be generated inside the MCP package, built on the SDK package's client.

#### Scenario: Same operations

- **WHEN** the MCP package is generated for an API whose tools match the SDK methods
- **THEN** it has no resource or client code of its own

#### Scenario: Operation that differs

- **WHEN** a tool's input differs from the SDK method, for example because credentials are removed or a file is sent as base64
- **THEN** the tool has the same name, input and result as in the standalone MCP project

### Requirement: MCP package runs without a build

The MCP package's start scripts SHALL run its TypeScript source directly, with Bun in a Bun monorepo and with `jiti` otherwise. The start scripts SHALL load the package's `.env` file when there is one. The package SHALL NOT have a `dev` script, and its dependencies SHALL NOT need an install script.

#### Scenario: Tool call over stdio

- **WHEN** the workspace is installed, the MCP package is started and a tool is called
- **THEN** the call reaches the API through the SDK package and returns its result

#### Scenario: Settings in .env

- **WHEN** the MCP package's `.env` sets `SPECEMIT_MCP_PORT` and the HTTP server is started
- **THEN** it listens on that port, with Bun and with Node

#### Scenario: Install with blocked scripts

- **WHEN** the package manager refuses install scripts by default, as pnpm 11 does
- **THEN** a normal and a frozen install succeed without a change to the repository's settings

### Requirement: Packages follow the repository's conventions

A new generated package SHALL use the type-check script name and the TypeScript version that most member packages use, and SHALL have no such script when no member has one. When the repository uses Prettier, each package SHALL have a Prettier configuration that matches its generated files, unless formatting is off or uses another formatter. Specemit SHALL NOT change shared configuration, lint or task runner files.

#### Scenario: Type check script

- **WHEN** the member packages check types with a script named `check-types`
- **THEN** both generated packages have `check-types`, and running it through the repository passes

#### Scenario: Format check

- **WHEN** the repository's Prettier check covers its TypeScript and Markdown files and passed before
- **THEN** it passes with the generated packages

#### Scenario: No convention

- **WHEN** no member has a type-check script and the repository does not use Prettier
- **THEN** the packages have neither

### Requirement: User changes in package.json are kept

When a generated package already has a `package.json` that the manifest lists, the CLI SHALL add only missing entries and SHALL NOT change or remove existing ones. It SHALL report generated entries whose value differs, and say that an install is needed when it added a dependency.

#### Scenario: Changed version

- **WHEN** the user changed the `zod` version or added a script, and the package is generated again
- **THEN** both stay, and the run reports the `zod` version it needs

#### Scenario: SDK language changed

- **WHEN** the configuration switches the SDK to JavaScript and `exports` still names `./src/index.ts`
- **THEN** the run reports the `exports` entry and the value it needs

#### Scenario: New dependency

- **WHEN** the new output needs a dependency that `package.json` lacks
- **THEN** it is added, the other entries stay as they are, and the run says to install

### Requirement: Renamed packages stop the run

When the configured package name differs from the one in `package.json`, or the MCP package still depends on the SDK's old name, the CLI SHALL stop before writing, name each workspace `package.json` that has the old name, and exit with code 2.

#### Scenario: Package renamed in the configuration

- **WHEN** `sdk.packageName` changes and the SDK, MCP and app `package.json` files have the old name
- **THEN** the CLI names those files, writes nothing and exits with code 2

### Requirement: MCP needs a matching SDK package

In the monorepo layout `mcp` SHALL require a TypeScript SDK with the `fetch` client. `specemit mcp`, and `generate` with `mcp` but without `sdk`, SHALL require an SDK package generated from the same specification and grouping. The Dockerfile option SHALL be rejected because the package cannot be installed on its own.

#### Scenario: SDK is missing or out of date

- **WHEN** `specemit mcp` runs and the SDK package is missing or was generated from another version of the specification
- **THEN** the CLI tells the user to run `specemit generate`, writes nothing and exits with code 2

#### Scenario: Unsupported option

- **WHEN** `mcp` is selected with the axios client, JavaScript output or the Dockerfile option
- **THEN** the CLI names the option, writes nothing and exits with code 2

### Requirement: Preview of a monorepo layout

`specemit preview` SHALL show the targets of the SDK package and the MCP package in one site.

#### Scenario: Preview after generate

- **WHEN** docs and MCP were generated in the monorepo layout and `specemit preview` is run
- **THEN** the site has both the Docs and the MCP views

#### Scenario: MCP commands

- **WHEN** the MCP view shows how to run the package
- **THEN** it names the package's folder and its `start` scripts for the repository's package manager, and no build command
