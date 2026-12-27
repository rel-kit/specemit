## MODIFIED Requirements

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

## ADDED Requirements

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
