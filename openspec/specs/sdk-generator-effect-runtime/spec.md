## Purpose

Preserve the SDK generator's public and generated-output contracts while making each generation run isolated, deterministic, observable, and safely managed across supported OpenAPI inputs and runtime targets.

## Requirements

### Requirement: Public SDK generator compatibility

The generator MUST preserve the existing `createClient(userConfig): Promise<Client[]>` contract, `defineConfig`, docs and upload helpers, and the published root, `./node`, `./types/*`, and `./fixtures/*` export paths.

#### Scenario: Existing package consumer runs after the refactor

- **WHEN** an existing API, docs, integration-test, or Spec Kit consumer imports the generator through a currently published package specifier
- **THEN** the import resolves with the same public callable and type surface
- **AND** invoking `createClient` returns the same Promise-shaped result contract

### Requirement: Exact generated-output compatibility

For every approved positive parity entry, the generator MUST preserve sorted relative output paths and exact generated source/documentation bytes except for explicitly authorized corrections. These are generated package dependency metadata, Angular HttpClient ownership and cancellable Promise bridging, Node fetch implementation/type consistency, and their corresponding examples, fingerprints, provenance, manifest digests, and archive bytes. Reviewed golden reconciliation MUST retain fixture semantics, output identities and counts and MUST NOT weaken deterministic or equivalent-input assertions.

#### Scenario: Canonical OpenAPI inputs are regenerated

- **WHEN** approved OpenAPI v2, OpenAPI v3, docs-upload JSON, and docs-upload YAML fixtures are generated with recorded configurations
- **THEN** each source/documentation relative path and SHA-256 content hash matches the baseline
- **AND** file-tree shape, public result counts, and issue counts remain compatible
- **AND** output differences are limited to the documented metadata and authorized transport corrections

#### Scenario: Supported client targets are regenerated

- **WHEN** the representative v3 contract is generated for fetch, axios, Angular, Node, and XHR targets
- **THEN** each target matches its approved source path and byte baseline
- **AND** no generated artifact imports Effect

#### Scenario: Angular and Node clients use their declared transports

- **WHEN** Angular or Node SDK output is independently installed and compiled
- **THEN** strict TypeScript compilation succeeds without diagnostic exemptions
- **AND** Angular receives an explicitly supplied HttpClient while facade methods retain their cancellable Promise contract
- **AND** cancelling an Angular facade request unsubscribes its underlying observable
- **AND** Node defaults and configured overrides use compatible node-fetch request and response types

#### Scenario: Generated Angular examples and optional tests are consumed

- **WHEN** an Angular SDK is generated with examples and optional tests
- **THEN** initialization snippets supply HttpClient in the consumer's injection context
- **AND** generated tests supply a real HttpClient without requiring production JIT compiler dependencies
- **AND** emitted test-only dependencies are declared as development dependencies
- **AND** setup snippets and generated tests compile with the SDK, and the generated tests execute successfully

### Requirement: Equivalent semantic inputs

Semantically equivalent supported JSON and YAML OpenAPI inputs MUST produce equivalent artifacts and rendered documentation data.

#### Scenario: Equivalent upload fixtures use different serializations

- **WHEN** the approved docs-upload contract is supplied once as JSON and once as YAML using the same generation options
- **THEN** both runs produce the same artifact paths and bytes
- **AND** both runs produce the same documentation navigation, page identities, and representative content

### Requirement: Generation-run isolation

Each generation run MUST use only its own normalized configuration, input, output location, templates, and policies, without reading mutable configuration from another run.

#### Scenario: Distinct configurations execute concurrently

- **WHEN** two test runs execute concurrently with different client choices, naming rules, and output paths
- **THEN** each result and generated output contains only its own configuration choices
- **AND** neither output path contains artifacts from the other run

#### Scenario: Production ordering remains compatible

- **WHEN** callers do not opt into a different tested policy
- **THEN** multiple configured clients execute with the existing production concurrency and ordering behavior

### Requirement: Stable expected-failure contract

Expected configuration, input, parsing, blocking-issue, template, artifact, write, and output-processing failures MUST be distinguishable by stable tags or public issue codes, preserve useful source context, and MUST NOT be classified from platform-dependent message text.

#### Scenario: Invalid fixtures are processed

- **WHEN** malformed JSON, malformed YAML, unsupported-version, unresolved-reference, empty-operation, or oversize-metadata fixtures are supplied
- **THEN** the generator reports the approved stable public error or issue code, source kind, and blocking severity
- **AND** it does not report a successful generated result for that input

#### Scenario: A filesystem or output process fails

- **WHEN** artifact writing or configured output processing fails
- **THEN** the public boundary reports the compatible generation issue contract
- **AND** internal diagnostics retain the structured underlying failure reason without relying on a message regex

### Requirement: Deterministic planning and controlled runtime effects

Parsing, normalization, naming, artifact planning, and rendering MUST remain deterministic for identical inputs, while filesystem, path, subprocess, configuration-loading, and lifecycle effects MUST execute through substitutable runtime capabilities.

#### Scenario: Artifact planning is tested without external effects

- **WHEN** artifact planning is evaluated with a parsed client, templates, and normalized options
- **THEN** it returns the same immutable artifact manifest for identical values
- **AND** the evaluation requires no real filesystem writes or subprocesses

#### Scenario: Runtime capability is substituted in a test

- **WHEN** a test supplies controlled file, input, template, or process behavior
- **THEN** the generator uses that supplied behavior
- **AND** success, failure, timeout, and cleanup outcomes can be asserted without leaking real resources

### Requirement: Safe runtime diagnostics

Every independently callable domain operation MUST emit structured, safe lifecycle/outcome logs, spans, and bounded workload/duration metrics, including interruption. Logs MUST reach the configured sink and MUST NOT contain full contracts, generated source, secrets, headers, request bodies, or environment values.

#### Scenario: A generation run is observed

- **WHEN** generation progresses through configuration, input, parsing, issue validation, templates, artifact planning, writing, and output processing
- **THEN** diagnostics identify applicable stages, client, safe input identifier, output language/path, artifact and issue counts, and operation identifiers
- **AND** diagnostics can be captured without an external collector

#### Scenario: A domain operation is invoked independently

- **WHEN** an operation succeeds, fails, or is interrupted outside the complete generator workflow
- **THEN** its logs and metrics report the correct outcome and duration once
- **AND** child logging overrides do not change parent or sibling levels

### Requirement: Runtime resource cleanup

Temporary outputs, opened files, child processes, browser sessions, and local services started for generation verification MUST be scoped and released on success, failure, or interruption.

#### Scenario: Verification completes or fails

- **WHEN** parity, integration, or browser verification exits for any reason
- **THEN** its scoped temporary outputs and started processes are cleaned up
- **AND** the configured API and docs verification ports are free before completion is reported

### Requirement: Documented composable runtime contracts

Authored generator TypeScript declarations MUST document parameters, results, typed failures, required capabilities, and lifecycle semantics where applicable. Public compositional workflows MUST include checked usage examples.

#### Scenario: Consumer composes a domain operation

- **WHEN** a consumer follows the public service/layer documentation
- **THEN** the example typechecks against the installed runtime and describes execution and cleanup boundaries

### Requirement: Outcome-preserving runtime lifecycle

Domain execution MUST distinguish expected failures, defects, and interruption, finalize owned resources before termination, and preserve existing public error and worker response contracts.

#### Scenario: A worker is interrupted during acquisition or processing

- **WHEN** the owning run is cancelled or reaches its deadline
- **THEN** owned processes and temporary resources are finalized
- **AND** interruption remains distinguishable from an expected domain failure internally
- **AND** the external result remains compatible with the existing worker protocol

### Requirement: Generation runs on Node and Bun

Every generation capability (SDK, documentation, Scalar reference, Postman export and sync, MCP project, specification normalization) SHALL run with the file-system, path and process services of either Node or Bun supplied by the caller. The existing public entry points SHALL keep their current behaviour and default runtime for existing consumers.

#### Scenario: Positive fixtures generate under Node services

- **WHEN** the approved positive fixtures are generated with Node file-system, path and process services
- **THEN** each target's relative paths and file bytes match the output produced with Bun services

#### Scenario: Existing consumers are unaffected

- **WHEN** the docs application and the existing parity, artifact and public-compatibility suites run after the change
- **THEN** they pass without changes to their imports or expected output

### Requirement: Generator assets resolve from a relocated location

Templates and bundled assets used by the SDK, MCP and Scalar generators SHALL be resolvable from a location supplied by the caller, so the generators work when their source is bundled into another package. When no location is supplied, the current lookup SHALL apply.

#### Scenario: Assets served from a caller-supplied root

- **WHEN** generation runs with the template and asset root pointing at a copied asset folder outside the workspace packages
- **THEN** SDK, MCP and Scalar output is byte-identical to output produced with the default lookup

#### Scenario: Missing asset is reported

- **WHEN** a required template is absent from the supplied asset root
- **THEN** generation fails with the stable expected-failure contract naming the missing asset

### Requirement: Non-destructive artifact planning

The SDK generator SHALL be able to return its complete set of generated files without writing to or deleting from the file system, so a caller can apply its own write policy.

#### Scenario: Planning leaves the output path untouched

- **WHEN** SDK generation is run in planning mode with an output path that contains existing files
- **THEN** the generated files are returned in memory and the existing files are unchanged
