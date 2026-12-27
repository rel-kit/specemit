# Spec Delta

## ADDED Requirements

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
