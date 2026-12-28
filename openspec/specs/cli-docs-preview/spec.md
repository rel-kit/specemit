# cli-docs-preview Specification

## Purpose

Gives developers generated API documentation as Markdown/MDX they own, and one local, view-only preview site that shows every generated target the way the hosted viewer does.

## Requirements

### Requirement: Documentation output is Markdown with navigation

`specemit docs` SHALL write the API documentation under `docs/reference/` as Markdown pages: an overview page, an SDK configuration page and one page per operation with the SDK call, authentication, parameters, request body and responses, plus one `meta.json` per folder that sets the page order following Fumadocs' conventions.

#### Scenario: Every operation has a page

- **WHEN** `specemit docs` is run for a fixture specification
- **THEN** the overview, the SDK page and every operation are written, and the `meta.json` files list them all

#### Scenario: Pages compile as MDX

- **WHEN** a specification holds text such as `{id}`, `<token>` or a line starting with `export`
- **THEN** every `.mdx` page compiles as MDX and shows that text as written, and none of it runs as code

#### Scenario: Options of the former output

- **WHEN** the `docs` block of the configuration holds `basePath` or `blumeConfig`
- **THEN** the CLI names the removed option, says to delete it, and exits with code 2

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

The preview SHALL present one view per generated target: Docs and API Reference from `docs/`, Scalar (the live API reference), MCP (setup steps, client configuration, environment variables, tools and files), and Postman (collection download, import steps and requests) or OpenAPI (downloads). A target that the manifest does not list SHALL NOT have a view.

#### Scenario: All targets generated

- **WHEN** the manifest lists `docs`, `sdk`, `scalar`, `mcp` and `postman`
- **THEN** the preview navigation offers Docs, API Reference, Scalar, MCP and Postman views, no SDK view, and each loads without console errors

#### Scenario: Operations are listed in the Docs view

- **WHEN** the manifest lists `docs`
- **THEN** the Docs sidebar has one collapsible row per tag with that tag's operations

#### Scenario: Narrow screens

- **WHEN** the Docs view is narrower than 768 pixels
- **THEN** the sidebar is a bar with the current page and search, and opens the page tree over the content

#### Scenario: The address is printed when it works

- **WHEN** the preview starts
- **THEN** the CLI prints the address only once the server accepts connections, and exits 1 naming the port when it is taken

#### Scenario: Docs only

- **WHEN** the manifest lists only `docs`
- **THEN** the preview offers the Docs and API Reference views and no Scalar, MCP or Postman view

#### Scenario: Preview reflects the files on disk

- **WHEN** a page is edited or a target is regenerated while the preview is running, and the browser page is reloaded
- **THEN** every view shows the current content, and an edited page shows when it was changed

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

#### Scenario: Earlier build

- **WHEN** `--build` names a folder that holds an earlier build
- **THEN** the CLI replaces the folder with `--force`, and otherwise changes nothing and exits with code 2

#### Scenario: Protected folders

- **WHEN** `--build` names a file, a folder that holds anything an earlier build did not write, the project folder, a parent of it, or a folder that overlaps the generated output, also through a symbolic link or another letter case, with or without `--force`
- **THEN** the CLI writes and deletes nothing and exits with code 2

#### Scenario: Links out of the output folder

- **WHEN** a file of the output folder is a symbolic link to a file outside it
- **THEN** the CLI names the link, serves and copies nothing, and exits with code 2

#### Scenario: Pages from someone else

- **WHEN** a page holds a Mermaid diagram that names a remote image or font
- **THEN** the preview requests nothing from another address

### Requirement: Preview needs no other installation

The preview site SHALL ship inside the `specemit` package. `specemit preview` SHALL NOT install packages, change the project or need the network.

#### Scenario: Fresh project

- **WHEN** `specemit preview` is run in a project without `node_modules`
- **THEN** the preview is served and the project's files are unchanged

### Requirement: Preview stops cleanly

The preview server SHALL release its port and stop any child process when interrupted.

#### Scenario: Interrupt

- **WHEN** the preview process receives an interrupt signal
- **THEN** the port is free and no child process remains
