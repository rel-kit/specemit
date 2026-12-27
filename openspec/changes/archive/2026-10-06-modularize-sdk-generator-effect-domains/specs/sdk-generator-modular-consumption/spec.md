## Purpose

Allow consumers to install the SDK capabilities they need with complete dependency declarations while keeping existing generator imports and configuration behavior compatible.

## ADDED Requirements

### Requirement: Independently installed SDK core

The system MUST provide an independently consumable SDK core whose production installation does not require Postman, MCP, or offline reference adapters.

#### Scenario: Core is installed without the full facade

- **WHEN** a consumer installs only the core and its declared production dependencies in an isolated project
- **THEN** it can generate and compile approved SDK fixtures without root-hoisted dependencies or optional adapters

### Requirement: Compatible configuration loading

The system MUST preserve existing file discovery, executable configuration, inheritance, environment overrides, normalization, programmatic precedence, callback behavior, and accepted array configurations.

#### Scenario: Existing configuration is loaded through the extracted core

- **WHEN** a previously supported configuration is supplied to the core or compatibility facade
- **THEN** it produces the same normalized configuration and resulting SDK behavior

### Requirement: Browser-safe contracts and directed dependencies

Portable contracts MUST be consumable in a browser without server implementation or process/filesystem capabilities. Extracted workspaces MUST declare their directly imported dependencies and MUST NOT contain dependency cycles.

#### Scenario: Browser imports artifact contracts

- **WHEN** a browser bundle imports the existing artifact contract entrypoint
- **THEN** no server SDK, subprocess, or filesystem implementation enters its module graph

### Requirement: Complete generated package metadata

Generated package metadata MUST declare packages referenced by emitted runtime or type imports, distinguishing consumer-owned framework peers from packaged dependencies.

#### Scenario: A generated client is independently installed

- **WHEN** an approved client artifact is installed using its generated metadata
- **THEN** its imports resolve and its TypeScript output compiles
- **AND** framework peer overrides are preserved when explicitly supplied
