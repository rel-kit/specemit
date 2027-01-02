# cli-output-manifest Specification

## Purpose

Defines where the CLI writes generated output and how that output is recorded, so the user owns and versions it locally and a re-run never destroys files the CLI did not create.

## Requirements

### Requirement: One output folder with a folder per target

The CLI SHALL write all generated files beneath one output folder, `./specemit` by default or the folder given with `--out` or the configuration file, with each target in its own subfolder: `sdk/`, `docs/`, `scalar/`, `postman/`, `mcp/` and `openapi/`. When the configuration sets the monorepo layout, the CLI SHALL instead write beneath the SDK package folder and the MCP package folder that layout defines.

#### Scenario: Several targets in one run

- **WHEN** `specemit generate ./openapi.json -t sdk -t postman -o ./generated` is run
- **THEN** the SDK is written under `./generated/sdk/` and the collection under `./generated/postman/`
- **AND** no file is written outside `./generated`

#### Scenario: Monorepo layout

- **WHEN** `sdk` and `mcp` are generated in the monorepo layout
- **THEN** files are written only in the two package folders, each with its own manifest listing the files in that folder

### Requirement: Manifest records every run

Each successful run SHALL write `specemit.manifest.json` at the output folder root recording the manifest version, the CLI version, the source kind and its raw and normalized SHA-256 hashes, the API title and version, and for each target its effective options and every file path with its SHA-256 hash. In the monorepo layout each package folder SHALL have its own manifest, which SHALL also record the layout and list paths relative to that folder. The manifest SHALL NOT contain credentials or header values.

#### Scenario: Manifest lists generated files

- **WHEN** the `sdk` target is generated
- **THEN** every file under `sdk/` appears in the manifest's `targets.sdk.files` with a matching SHA-256 hash

#### Scenario: Other targets are preserved

- **WHEN** `specemit postman` is run in an output folder whose manifest already lists an `sdk` target
- **THEN** the manifest still lists the `sdk` target unchanged and now also lists `postman`

#### Scenario: Manifest in a monorepo package

- **WHEN** the SDK package is generated in the monorepo layout
- **THEN** its manifest records the layout and lists `src/index.ts`

### Requirement: Deterministic output

Generating the same specification with the same options and CLI version SHALL produce byte-identical files and a byte-identical manifest. The manifest SHALL NOT contain timestamps, absolute paths or machine-specific values.

#### Scenario: Repeat run is a no-op in version control

- **WHEN** the same generate command is run twice in a row
- **THEN** version control reports no changes after the second run

### Requirement: The CLI replaces only files it owns

On a re-run the CLI SHALL remove only the files the previous manifest lists for the targets being regenerated before writing the new files. If a target folder contains a file the manifest does not list, the CLI SHALL stop before writing anything and exit with code 2, unless `--force` is passed. In the monorepo layout, where packages also hold the user's own files, the CLI SHALL stop only when a file it needs to write already exists and the manifest does not list it, and SHALL leave every other unlisted file alone; `--force` SHALL replace only the files it needs to write, and never a `package.json` the manifest does not list.

#### Scenario: Stale generated file is removed

- **WHEN** an operation is removed from the specification and the `sdk` target is regenerated
- **THEN** generated files that no longer apply are deleted and the manifest no longer lists them

#### Scenario: Unowned file blocks the run

- **WHEN** a user-created file exists inside a target folder and the target is regenerated without `--force`
- **THEN** the CLI names the unowned file, writes nothing and exits with code 2
- **AND** the user-created file is unchanged

#### Scenario: First run into a non-empty folder

- **WHEN** the output folder has no manifest and a target folder already contains files
- **THEN** the CLI stops with exit code 2 unless `--force` is passed

#### Scenario: User files in a monorepo package

- **WHEN** the SDK package holds `node_modules` and a user's `src/custom.test.ts` and is regenerated
- **THEN** the run succeeds, both are unchanged and the manifest does not list them

#### Scenario: Existing package in the way

- **WHEN** the chosen package folder already has a `package.json` that Specemit did not write
- **THEN** the CLI names the file, writes nothing in either package and exits with code 2, also with `--force`

### Requirement: A re-run restores generated files

When a file the manifest lists for a target being regenerated was edited or deleted on disk, the CLI SHALL report it as changed and rewrite it with the generated content, so that after a successful run every listed file matches its recorded hash. In the monorepo layout `package.json` SHALL keep the user's changes instead, and its recorded hash SHALL be that of the file as written.

#### Scenario: Edited generated file is restored

- **WHEN** a generated file is edited by hand and the target is regenerated from the same specification
- **THEN** the run reports that file as changed and rewrites it
- **AND** its content matches the hash recorded in the manifest

#### Scenario: Deleted generated file is restored

- **WHEN** a generated file is deleted and the target is regenerated
- **THEN** the file is written again and reported as created or changed

#### Scenario: Dry run shows the restoration

- **WHEN** a generated file was edited and the target is regenerated with `--dry-run`
- **THEN** the file is listed as changed and is not rewritten

#### Scenario: Edited package.json in a monorepo package

- **WHEN** the user edited the `package.json` of a generated package and the package is regenerated
- **THEN** the edits stay and the recorded hash matches the file

### Requirement: Dry run

With `--dry-run` the CLI SHALL print the files each target would create, change and delete and SHALL NOT write, change or delete any file.

#### Scenario: Dry run leaves the folder untouched

- **WHEN** `specemit generate --dry-run` is run
- **THEN** the planned file list is printed and the output folder and manifest are byte-identical to before

### Requirement: Output is local and self-contained

The CLI SHALL NOT upload the specification or generated output to a Specemit service, create a hosted project, or require an account. The only network access SHALL be fetching a specification URL the user supplied and fetching packages the user asked to install.

#### Scenario: Offline generation from a file

- **WHEN** a local specification is generated with the network unavailable
- **THEN** every target that does not need a package install completes successfully
