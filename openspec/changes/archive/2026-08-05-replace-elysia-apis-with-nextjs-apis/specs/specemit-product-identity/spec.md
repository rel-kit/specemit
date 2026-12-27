## MODIFIED Requirements

### Requirement: Active workspaces use the Specemit namespace
Every active first-party workspace and every active dependency or import that targets one SHALL use the corresponding `@specemit/*` package name. The system MUST NOT provide an alias, compatibility package, or deprecated export for `@swtosdk/*`. The active workspace set SHALL include the root, docs, UI, SDK generator, and SDK generator templates workspaces, and SHALL NOT include removed standalone API or contracts workspaces.

#### Scenario: Workspace namespace is renamed as one breaking change
- **WHEN** the workspace manifests, dependency graph, TypeScript references, package filters, and shared UI aliases are inspected
- **THEN** the root, docs, UI, SDK generator, and SDK generator templates workspaces use their approved `@specemit/*` names and resolve without an `@swtosdk/*` fallback
- **AND** no active first-party workspace named `@specemit/api` or `@specemit/contracts` remains
