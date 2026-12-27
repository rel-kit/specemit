# cli-docs-preview Specification

## Purpose

Gives developers generated API documentation as Markdown/MDX they own, and one local, view-only preview site that shows every generated target the way the hosted viewer does.

## Requirements

### Requirement: Documentation output is Blume-ready Markdown

`specemit docs` SHALL write the API documentation under `docs/` as Markdown/MDX pages that a Blume site renders without custom imports: an overview page, one page per tag, one page per operation with parameters, request bodies, responses and code samples, and navigation metadata. A Blume configuration file SHALL be included unless `--no-blume-config` is passed.

#### Scenario: Docs render in a Blume site

- **WHEN** the `docs/` output for a fixture specification is built with Blume
- **THEN** the build succeeds and the overview, every tag and every operation is reachable from the navigation

#### Scenario: Content only

- **WHEN** `specemit docs --no-blume-config` is run
- **THEN** the Markdown pages and navigation metadata are written and no Blume configuration file is written

### Requirement: Equivalent inputs give equivalent docs

Semantically equivalent JSON and YAML specifications SHALL produce identical documentation pages and navigation.

#### Scenario: JSON and YAML fixtures

- **WHEN** the same contract is supplied once as JSON and once as YAML with the same options
- **THEN** the `docs/` output is byte-identical

### Requirement: Preview locates the output on its own

`specemit preview` SHALL find the configuration file and the output folder (or use the folder given as its argument), read the manifest, and serve a local site on one port. It SHALL fail with exit code 2 and a message naming the missing piece when no manifest is found.

#### Scenario: Preview after generate

- **WHEN** `specemit generate` then `specemit preview` are run in the same project with no arguments
- **THEN** the preview serves the output that was just generated and prints its local URL

#### Scenario: Nothing to preview

- **WHEN** `specemit preview` is run where no manifest exists
- **THEN** the CLI says which folder it searched and how to generate output, and exits with code 2

### Requirement: Preview shows every generated target in one site

The preview SHALL present one view per generated target: Docs and API Reference from `docs/`, SDK (installation, usage and the generated file tree with source), Scalar (the live API reference), MCP (tools, transports, required environment variables and client configuration), and Postman/OpenAPI (collection summary, import steps and downloads). A target that the manifest does not list SHALL NOT have a view.

#### Scenario: All targets generated

- **WHEN** the manifest lists `docs`, `sdk`, `scalar`, `mcp` and `postman`
- **THEN** the preview navigation offers Docs, API Reference, SDK, Scalar, MCP and Postman views and each loads without console errors

#### Scenario: Docs only

- **WHEN** the manifest lists only `docs`
- **THEN** the preview offers the Docs and API Reference views and no SDK, Scalar, MCP or Postman view

#### Scenario: Preview reflects the files on disk

- **WHEN** a target is regenerated while no preview is running and the preview is started again
- **THEN** every view shows the regenerated content

### Requirement: Preview is view-only

The preview SHALL NOT offer editing, saving, sharing, publishing, upload, AI chat or analytics, and SHALL NOT modify the user's output folder or send its contents to any remote service.

#### Scenario: No cloud controls

- **WHEN** every preview view is inspected
- **THEN** no edit, share, publish, upload, rotate-token or chat control is present

#### Scenario: Output folder is untouched

- **WHEN** a preview is started and stopped
- **THEN** every file listed in the manifest still matches its recorded hash

### Requirement: Preview can be built as a static site

`specemit preview --build <dir>` SHALL write the same site as static files to the given folder instead of serving it.

#### Scenario: Static build

- **WHEN** `specemit preview --build ./site` is run
- **THEN** `./site` contains an `index.html` that shows the same views when served by any static file server

### Requirement: Preview dependency is explicit

When the documentation site engine is not installed, `specemit preview` SHALL NOT install anything silently. It SHALL print the install command and exit with code 2, or install it when `--install` is passed.

#### Scenario: Engine missing

- **WHEN** `specemit preview` is run in a project without the site engine installed
- **THEN** the CLI prints the exact install command and exits with code 2 without changing the project

### Requirement: Preview stops cleanly

The preview server SHALL release its port and stop any child process when interrupted.

#### Scenario: Interrupt

- **WHEN** the preview process receives an interrupt signal
- **THEN** the port is free and no child process remains
