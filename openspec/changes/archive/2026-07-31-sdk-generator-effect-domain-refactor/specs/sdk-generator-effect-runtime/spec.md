## Purpose

Preserve the SDK generator's public and generated-output contracts while making each generation run isolated, deterministic, observable, and safely managed across supported OpenAPI inputs and runtime targets.

## ADDED Requirements

### Requirement: Public SDK generator compatibility
The generator MUST preserve the existing `createClient(userConfig): Promise<Client[]>` contract, `defineConfig`, docs and upload helpers, and the published root, `./node`, `./types/*`, and `./fixtures/*` export paths.

#### Scenario: Existing package consumer runs after the refactor
- **WHEN** an existing API, docs, integration-test, or Spec Kit consumer imports the generator through a currently published package specifier
- **THEN** the import resolves with the same public callable and type surface
- **AND** invoking `createClient` returns the same Promise-shaped result contract

### Requirement: Exact generated-output compatibility
For every approved positive parity entry, the generator MUST preserve sorted relative output paths and the exact bytes of every generated file unless a separately approved change explicitly revises that output contract.

#### Scenario: Canonical OpenAPI inputs are regenerated
- **WHEN** the approved OpenAPI v2, OpenAPI v3, docs-upload JSON, and docs-upload YAML fixtures are generated with their recorded configurations
- **THEN** each relative path and SHA-256 content hash matches the green baseline
- **AND** artifact metadata, file-tree shape, public result counts, and issue counts match the baseline

#### Scenario: Supported client targets are regenerated
- **WHEN** the representative v3 contract is generated for fetch, axios, Angular, Node, and XHR targets
- **THEN** each target matches its approved path and byte baseline
- **AND** no generated artifact imports Effect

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
The generator MUST emit structured logs and stage spans for generation runs with safe operational annotations, and MUST NOT log full contracts, generated source, secrets, headers, request bodies, or environment values.

#### Scenario: A generation run is observed
- **WHEN** generation progresses through configuration, input, parsing, issue validation, templates, artifact planning, writing, and output processing
- **THEN** diagnostics identify the stage and include applicable client, input identifier, output language, output path, artifact count, issue count, and operation identifier fields
- **AND** the diagnostics can be captured in tests without requiring an external telemetry collector

### Requirement: Runtime resource cleanup
Temporary outputs, opened files, child processes, browser sessions, and local services started for generation verification MUST be scoped and released on success, failure, or interruption.

#### Scenario: Verification completes or fails
- **WHEN** parity, integration, or browser verification exits for any reason
- **THEN** its scoped temporary outputs and started processes are cleaned up
- **AND** the configured API and docs verification ports are free before completion is reported
