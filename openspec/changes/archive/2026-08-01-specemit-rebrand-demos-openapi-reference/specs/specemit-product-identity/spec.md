## Purpose

Defines the clean Specemit identity used by active packages, runtime state, generated output, and current user-facing product surfaces while preserving historical records.

## ADDED Requirements

### Requirement: Active workspaces use the Specemit namespace
Every active first-party workspace and every active dependency or import that targets one SHALL use the corresponding `@specemit/*` package name. The system MUST NOT provide an alias, compatibility package, or deprecated export for `@swtosdk/*`.

#### Scenario: Workspace namespace is renamed as one breaking change
- **WHEN** the workspace manifests, dependency graph, TypeScript references, package filters, and shared UI aliases are inspected
- **THEN** the root, API, docs, contracts, UI, SDK generator, and SDK generator templates workspaces use their approved `@specemit/*` names and resolve without an `@swtosdk/*` fallback

### Requirement: Active product surfaces use the Specemit identity
Active product copy, metadata, API titles, runtime identifiers, tests, scripts, README content, current documentation, and generated source references SHALL use `Specemit`, `SPECEMIT`, or `specemit` according to their display or identifier context.

#### Scenario: Active-name audit passes
- **WHEN** the explicit active-surface audit scans root package and configuration files, `apps/**`, `packages/**`, tests, scripts, README content, and current product documentation
- **THEN** no old SWTOSDK brand variant is reported outside the reviewed exclusions

#### Scenario: Historical records retain their original language
- **WHEN** the clean rename is applied
- **THEN** historical specifications, archived OpenSpec changes, prior plans and evidence, vendored repositories, and Git history are not rewritten solely to replace the old name

### Requirement: Persisted and temporary identifiers follow the clean break
The remembered-document cookie, default local documentation storage directory, and first-party temporary-directory prefixes SHALL use Specemit identifiers. The system MUST NOT read, copy, or migrate data identified only by the previous names.

#### Scenario: New browser reference is remembered
- **WHEN** a current generated-document success is stored for later reopening
- **THEN** the browser uses the `specemit_remembered_docs` cookie and does not write the previous cookie name

#### Scenario: Default local storage starts under the new identity
- **WHEN** local persistence starts without an explicit directory override
- **THEN** it uses the `specemit-docs-storage` default and does not copy records from the previous default directory

### Requirement: Generated output changes only by approved identity substitutions
Generated banners and active generator references SHALL identify `@specemit/sdk-generator`. Across the established positive parity fixture matrix, the rename MUST NOT alter paths, artifact kinds, languages, publishability, source locations, file-tree shape, operations, models, or issue semantics.

#### Scenario: Rename parity is audited
- **WHEN** pre-change and post-change generated artifacts are compared for every positive parity entry
- **THEN** every byte difference is attributable to an approved old-to-Specemit identity substitution and any unexplained change fails verification

### Requirement: Current discovery surfaces reflect the Specemit experience
The landing page SHALL present Specemit with a static, low-contrast dot or circle hero pattern that does not obscure content or focus indicators. Current navigation and documentation SHALL link to curated demos, describe Docs, Code, and API Reference views, state that API Reference is read-only, and explain the clean-break impact on previously remembered references.

#### Scenario: Landing page remains usable at desktop and mobile sizes
- **WHEN** the landing page is viewed at supported desktop and mobile widths
- **THEN** Specemit branding and the static dotted hero render without motion, clipping, horizontal overflow, reduced text readability, or obscured focus indicators

#### Scenario: Users can discover both generation entry points
- **WHEN** a user reads current navigation or product documentation
- **THEN** they can reach the upload workflow and `/demos` and can distinguish the Docs, Code, and read-only API Reference views
