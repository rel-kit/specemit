## Purpose

Defines the clean Specemit identity used by active packages, runtime state, generated output, and current user-facing product surfaces while preserving historical records.

## Requirements

### Requirement: Active workspaces use the Specemit namespace

Every active first-party workspace and every active dependency or import that targets one SHALL use the corresponding `@specemit/*` package name, except the published command-line workspace, which SHALL be named `specemit` so that it installs and runs under that name. The system MUST NOT provide an alias, compatibility package, or deprecated export for `@swtosdk/*`. The active workspace set SHALL include the root, docs, guide, UI, SDK generator, SDK generator templates, and CLI workspaces, and SHALL NOT include removed standalone API or contracts workspaces.

#### Scenario: Workspace namespace is renamed as one breaking change

- **WHEN** the workspace manifests, dependency graph, TypeScript references, package filters, and shared UI aliases are inspected
- **THEN** the root, docs, guide, UI, SDK generator, and SDK generator templates workspaces use their approved `@specemit/*` names and resolve without an `@swtosdk/*` fallback
- **AND** no active first-party workspace named `@specemit/api` or `@specemit/contracts` remains

#### Scenario: The CLI workspace uses the published name

- **WHEN** the CLI workspace manifest is inspected
- **THEN** its package name is `specemit` and its executable is `specemit`
- **AND** no other first-party workspace uses an unscoped name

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

The landing page SHALL present Specemit as a command-line tool with a complete full-page design from header through footer: a hero with a copyable install-and-generate command, one entry per output (SDK, docs, Scalar, Postman, MCP) showing its command, a generate-preview-own workflow, previews of the generated output as screenshots and a short video, and a link to the developer guide. It SHALL keep the established visual system. The upload entry point, curated demo entry point and remembered-docs messaging SHALL appear only when the hosted upload feature is enabled.

#### Scenario: Landing page presents the CLI

- **WHEN** the landing page is viewed with every cloud feature flag off
- **THEN** the hero shows a copyable command that installs and runs `specemit`, and each of the five outputs is shown with the command that generates it
- **AND** the page links to the developer guide
- **AND** no upload drop area, upload call-to-action, demo entry point or remembered-docs area is present

#### Scenario: Commands can be copied

- **WHEN** a user activates the copy control beside a command by pointer or keyboard
- **THEN** the exact command text is placed on the clipboard and the control confirms it to sighted and screen-reader users

#### Scenario: Landing page matches the approved visual direction

- **WHEN** the landing page is viewed at supported desktop and mobile widths
- **THEN** it renders as a narrow centered product page with a sticky header, subtle full-page grid background, crisp border dividers, high-contrast black and Specemit-accent emphasis, dense technical content sections, a terminal or code-style hero companion, and numbered section markers
- **AND** it does not render as static copied HTML outside the React application

#### Scenario: Landing page remains usable at desktop and mobile sizes

- **WHEN** the landing page is viewed at supported desktop and mobile widths
- **THEN** Specemit branding and the static grid background render without motion, clipping, horizontal overflow, reduced text readability, overlapping controls, or obscured focus indicators
- **AND** command blocks scroll or wrap within their container instead of widening the page

#### Scenario: Output previews are shown

- **WHEN** the landing page is viewed
- **THEN** it shows screenshots of the generated docs preview and a short video with a poster image, each with alternative text, and the video does not autoplay with sound

#### Scenario: Users can discover both generation entry points

- **WHEN** a user reads current navigation or product documentation with every cloud feature flag off
- **THEN** they can reach the command that runs the CLI and the developer guide, and no link leads to the upload workflow or `/demos`
- **AND** when the hosted upload and hosted viewer features are enabled, they can also reach the upload workflow and `/demos` and can distinguish the Docs, Code, and read-only API Reference views
