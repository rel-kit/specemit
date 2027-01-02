# specemit-cli Specification

## Purpose

Lets a developer run every Specemit OpenAPI capability from a terminal or a CI job against a local file, a URL or stdin, interactively or through flags and a config file, on Node or Bun.

## Requirements

### Requirement: Published command on Node and Bun

The `specemit` package SHALL install from a package registry and expose a `specemit` executable that produces the same results when launched by Node (22.19 or newer) and by Bun (1.3.10 or newer), without requiring the repository's workspaces at run time.

#### Scenario: Packed package runs under Node

- **WHEN** the packed `specemit` tarball is installed into an empty project and `specemit --version` is run with Node
- **THEN** the command prints the package version and exits with code 0

#### Scenario: Same output under both runtimes

- **WHEN** the same specification and options are generated once under Node and once under Bun
- **THEN** both runs write identical file paths and file contents

### Requirement: Command surface covers every capability

The CLI SHALL provide the commands `init`, `generate`, `sdk`, `docs`, `scalar`, `postman`, `postman sync`, `mcp`, `mcp serve`, `convert`, `inspect`, `schema` and `preview`, each with `--help` output listing its arguments, options and defaults.

#### Scenario: Help lists every command

- **WHEN** `specemit --help` is run
- **THEN** every command named in this requirement appears with a one-line description

#### Scenario: Unknown command is rejected

- **WHEN** an unknown command or option is passed
- **THEN** the CLI prints the error and the closest valid usage to stderr and exits with code 2

### Requirement: Specification input sources

Commands that take a specification SHALL accept a file path, an `http` or `https` URL, or `-` for stdin, in JSON or YAML, for Swagger 2.0, OpenAPI 3.0.x, OpenAPI 3.1.x and Postman v2.x collections. When the argument is omitted the input SHALL come from the configuration file.

#### Scenario: Local YAML file

- **WHEN** `specemit inspect ./openapi.yaml` is run on a valid OpenAPI 3.0 YAML file
- **THEN** the CLI reports the API title, version, operation count and diagnostics and exits with code 0

#### Scenario: Remote URL with a header

- **WHEN** a specification URL is given with `--header "Authorization: Bearer <token>"`
- **THEN** the request carries that header and the fetched document is processed like a local file

#### Scenario: Stdin

- **WHEN** a specification is piped to `specemit inspect -`
- **THEN** the piped content is processed like a local file

#### Scenario: Unreachable or invalid input

- **WHEN** the input file does not exist, the URL fails or times out, or the document is not a supported specification
- **THEN** the CLI prints the reason and any diagnostics to stderr, writes no output files, and exits with code 3

### Requirement: One validated document for every target

Every generating command SHALL validate the input and normalize it to OpenAPI 3.1 once, and SHALL give every selected target that same normalized document. External `$ref`s SHALL be resolved before validation unless `--no-bundle` is passed.

#### Scenario: Swagger 2.0 input

- **WHEN** `specemit generate` runs on a Swagger 2.0 document with the `sdk` and `postman` targets
- **THEN** both targets are produced from the same upgraded OpenAPI 3.1 document

#### Scenario: External reference

- **WHEN** a specification references a schema in a sibling file
- **THEN** the reference is resolved and generation succeeds
- **AND** with `--no-bundle` the run fails with a diagnostic naming the external reference and exit code 3

### Requirement: Interactive prompting for missing answers

When stdin and stdout are terminals, the CLI SHALL ask for each required answer that neither a flag nor the configuration file supplied: the specification location, the targets to generate, target options that have no default, and the output folder. It SHALL NOT ask for an answer that was supplied.

#### Scenario: No arguments in a terminal

- **WHEN** `specemit` is run in a terminal with no arguments and no configuration file
- **THEN** it prompts for the specification location, the targets and the output folder, generates the selected targets, and offers to save the answers to `specemit.config.ts`

#### Scenario: Partly supplied

- **WHEN** `specemit generate ./openapi.yaml` is run in a terminal with no targets given
- **THEN** it prompts for the targets and the output folder only

#### Scenario: Protected URL

- **WHEN** fetching the specification URL returns 401 or 403 in a terminal
- **THEN** the CLI prompts for a header value with masked input and retries
- **AND** the value is not written to the configuration file, the manifest or any log

#### Scenario: Prompt cancelled

- **WHEN** the user cancels a prompt
- **THEN** the CLI writes no files and exits with code 130

### Requirement: Non-interactive operation

The CLI SHALL NOT prompt when stdin or stdout is not a terminal, when a CI environment is detected, or when `--yes` or `--json` is passed. A required answer that is still missing SHALL fail the run with exit code 2 and a message naming the flag or configuration key that supplies it.

#### Scenario: CI run with a missing input

- **WHEN** `specemit generate` is run without a terminal, an input argument or a configuration file
- **THEN** the CLI exits with code 2 and names the input argument and the `input` configuration key

#### Scenario: Machine-readable result

- **WHEN** a generating command is run with `--json`
- **THEN** stdout contains exactly one JSON document describing the targets, files and diagnostics
- **AND** progress and log lines go to stderr

### Requirement: Configuration file

The CLI SHALL read `specemit.config.ts`, `.js` or `.json` from the working directory or the path given with `--config`, validated through an exported `defineConfig` helper. Flags SHALL override the configuration file, and the configuration file SHALL override defaults. `specemit init` SHALL write a configuration file from the interactive answers without generating, except that it SHALL also generate the selected targets when the user accepts the monorepo setup and selects `sdk` or `mcp`.

#### Scenario: Config drives generate

- **WHEN** a configuration file names an input, an output folder and three targets and `specemit generate` is run with no arguments
- **THEN** those three targets are generated into that folder with no prompts

#### Scenario: Flag overrides config

- **WHEN** the configuration file sets the SDK client to `fetch` and `specemit sdk --client axios` is run
- **THEN** the generated SDK uses the axios client

#### Scenario: Invalid config

- **WHEN** the configuration file contains an unknown target or an invalid option value
- **THEN** the CLI names the offending key and exits with code 2

#### Scenario: Init outside a monorepo

- **WHEN** `specemit init` is run in a folder that is not a monorepo root
- **THEN** it writes the configuration file and generates nothing

#### Scenario: Init with the monorepo setup

- **WHEN** the user accepts the monorepo setup and selects `sdk` and `docs`
- **THEN** `init` saves both targets and the monorepo layout in the configuration file and generates both targets

### Requirement: Target options map to generator options

Each target command SHALL expose the options its generator supports today: SDK client, language, package name, tests and formatter; Postman folder strategy, request naming, example resolution and auth inclusion; MCP transport, name, tag, operation and method selection, read-only, deprecated inclusion, base URL and Dockerfile; conversion format and provenance; schema output kind.

#### Scenario: SDK client selection

- **WHEN** `specemit sdk ./openapi.json --client axios --tests` is run
- **THEN** the SDK output uses the axios client and includes generated tests

#### Scenario: MCP operation selection

- **WHEN** `specemit mcp ./openapi.json --read-only --tag pets` is run
- **THEN** the generated MCP project exposes only read operations tagged `pets`

#### Scenario: Unsupported option value

- **WHEN** an option receives a value outside its allowed set
- **THEN** the CLI lists the allowed values and exits with code 2

### Requirement: Postman collection sync

`specemit postman sync` SHALL update an existing Postman collection from the specification and report the added, changed and removed requests.

#### Scenario: Collection is updated

- **WHEN** `specemit postman sync ./openapi.json --collection ./api.postman_collection.json --report ./changes.json` is run after an operation was added to the specification
- **THEN** the collection gains the new request and `changes.json` lists it as added

### Requirement: Conversion and schema commands

`specemit convert` SHALL write the normalized OpenAPI 3.1 document as JSON, YAML or both from any supported input, including a Postman collection. `specemit schema` SHALL convert a JSON Schema file to Zod, TypeScript types, or both.

#### Scenario: Postman collection to OpenAPI

- **WHEN** `specemit convert ./api.postman_collection.json --format both` is run
- **THEN** `openapi.json` and `openapi.yaml` describing the collection's requests are written

#### Scenario: JSON Schema to Zod

- **WHEN** `specemit schema ./user.schema.json --to zod` is run
- **THEN** a Zod schema equivalent to the JSON Schema is written to stdout or the file given with `-o`

### Requirement: Serve MCP tools from a specification

`specemit mcp serve` SHALL start an HTTP MCP server on a local port whose tools are the selected operations of the specification, without generating a project, and SHALL stop cleanly on interrupt.

#### Scenario: Tools are listed

- **WHEN** `specemit mcp serve ./openapi.json --port 8787` is running and an MCP client lists tools
- **THEN** the client receives one tool per selected operation

#### Scenario: Interrupt releases the port

- **WHEN** the process receives an interrupt signal
- **THEN** the server stops and the port is free

### Requirement: Stable exit codes and diagnostics

The CLI SHALL exit with 0 on success, 1 when generation fails, 2 for usage or configuration errors, 3 when the input is unreachable or invalid, and 130 when a prompt is cancelled. Errors SHALL be printed to stderr with the failing phase and any specification diagnostics, and SHALL NOT include header values or other secrets.

#### Scenario: Generation failure

- **WHEN** a target fails after the input was accepted
- **THEN** the CLI names the target and the failing phase and exits with code 1

#### Scenario: Secrets are not echoed

- **WHEN** a run that used `--header` fails
- **THEN** the header value does not appear in stdout, stderr or `--json` output
