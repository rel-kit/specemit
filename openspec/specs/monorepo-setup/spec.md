# monorepo-setup Specification

## Purpose

Lets `specemit init` turn a specification into an SDK package that the other packages of the same monorepo can import.

## Requirements

### Requirement: Monorepo detection

`specemit init` SHALL treat the working directory as a monorepo root when the package manager it uses (pnpm, npm, Yarn or Bun) has a package workspace declared there with at least one member package. Only the file that package manager reads SHALL count: `pnpm-workspace.yaml` for pnpm, `package.json` for the others. Turbo, Nx and Lerna repositories SHALL be recognized only through that workspace.

#### Scenario: Workspace with member packages

- **WHEN** `init` runs in an npm, Yarn or Bun folder whose `package.json` has `workspaces`, or a pnpm folder whose `pnpm-workspace.yaml` has `packages`, and a matching package exists
- **THEN** the folder is treated as a monorepo root

#### Scenario: pnpm settings file only

- **WHEN** `pnpm-workspace.yaml` holds settings but no `packages`
- **THEN** the folder is not treated as a monorepo root

#### Scenario: Leftover pnpm file

- **WHEN** a Bun or npm monorepo also holds a `pnpm-workspace.yaml`
- **THEN** the workspace is read from and edited in `package.json`, and `pnpm-workspace.yaml` is not changed

#### Scenario: Workspace declared for another package manager

- **WHEN** a pnpm repository declares `workspaces` only in `package.json`
- **THEN** the folder is not treated as a monorepo root

#### Scenario: Unsupported monorepo

- **WHEN** `init` runs in a repository that shares code only through Nx tsconfig paths, `lerna.json`, Rush or a Deno workspace
- **THEN** no monorepo question is asked and `init` behaves as it does today

#### Scenario: Not a monorepo root

- **WHEN** `init` runs in a folder that declares no workspace
- **THEN** no monorepo question is asked and `init` behaves as it does today

### Requirement: Setup question

In a terminal at a monorepo root, `init` SHALL ask first whether to set up for the monorepo, naming the package manager and Turbo or Nx when present. The question SHALL say that `init` will generate packages and add them to the workspace. The setup SHALL apply only when `sdk` or `mcp` is selected; selecting `mcp` alone SHALL also select `sdk`, with a message.

#### Scenario: Accepted

- **WHEN** the user accepts and selects `sdk`
- **THEN** `init` continues with the package name, the apps and the install question

#### Scenario: Declined

- **WHEN** the user declines
- **THEN** `init` behaves as it does today

#### Scenario: Only MCP selected

- **WHEN** the user accepts and selects only `mcp`
- **THEN** `init` says that MCP uses the SDK package and includes `sdk`

#### Scenario: Neither SDK nor MCP selected

- **WHEN** the user accepts but selects neither `sdk` nor `mcp`
- **THEN** `init` writes only the configuration file, without adding the monorepo layout

#### Scenario: Layout is already configured

- **WHEN** the configuration already has the monorepo layout and the user declines the setup or selects neither `sdk` nor `mcp`
- **THEN** `init` keeps the saved layout settings

#### Scenario: No terminal

- **WHEN** `init` runs without a terminal, in CI, or with `--yes` or `--json`
- **THEN** no setup is offered and `init` behaves as it does today

### Requirement: Proposed package name

The setup SHALL load the specification or collection and propose `@<scope>/<name>`, which the user can edit. The scope SHALL be the root package's scope, else the one most member packages share, else the root package's name, else the root folder's name. The name SHALL be the last part of the chosen package folder. A package name already in the configuration SHALL be used without asking.

#### Scenario: Scoped root package

- **WHEN** the root package is `@specemit/root` and the SDK package folder is `./packages/petstore`
- **THEN** the proposed name is `@specemit/petstore`

#### Scenario: MCP package

- **WHEN** `mcp` is also selected in that monorepo
- **THEN** `@specemit/mcp` is proposed as the MCP package name

#### Scenario: Root without a scope

- **WHEN** the root package is `acme`, no member package has a scope, and the SDK package folder is `./packages/billing`
- **THEN** the proposed name is `@acme/billing`

#### Scenario: Root without a name

- **WHEN** the root package has no name, no member package has a scope, the root folder is `Acme Shop` and the SDK package folder is `./packages/billing`
- **THEN** the proposed name is `@acme-shop/billing`

#### Scenario: Name is taken

- **WHEN** the accepted or saved name belongs to another package in the workspace
- **THEN** `init` says which folder uses it and asks for another name

#### Scenario: Invalid specification

- **WHEN** the specification cannot be loaded or is invalid
- **THEN** `init` reports it, writes nothing and exits with code 3

### Requirement: Suggested package folders

The setup SHALL use the monorepo layout and suggest `<parent>/<name>` for the SDK package and `<parent>/mcp` for the MCP package when `mcp` is selected. The parent SHALL be the folder where the workspace already keeps its packages, or `packages` when there is none. The name SHALL come from the title of the specification or collection, without format words such as Swagger and OpenAPI and without version numbers.

#### Scenario: Title with format words

- **WHEN** the title is `Swagger Petstore - OpenAPI 3.0`
- **THEN** the suggested folder is `./packages/petstore`

#### Scenario: Packages are kept elsewhere

- **WHEN** the workspace has `apps/*` and `libs/*`
- **THEN** the suggested folders are under `./libs` and the workspace declaration is not changed

### Requirement: Package folders in the workspace

When no workspace entry covers a package folder, the setup SHALL add that exact folder to the workspace, leaving the rest of the file unchanged.

#### Scenario: Folder is covered

- **WHEN** the workspace includes `packages/*` and the SDK package folder is `./packages/petstore`
- **THEN** the workspace declaration is not changed

#### Scenario: Folder is not covered

- **WHEN** the workspace includes only `apps/*` and the SDK package folder is `./packages/petstore`
- **THEN** the entry `packages/petstore` is added

#### Scenario: Folder cannot be used

- **WHEN** a package folder is outside the monorepo root, excluded by the workspace, or already holds another package
- **THEN** `init` explains why and asks for another folder, or exits with code 2 when `--out` supplied it

### Requirement: Configuration file follows the repository's format

When the repository uses Prettier, the setup SHALL write the configuration file in the repository's Prettier format. If that configuration cannot be loaded, the file SHALL be written as it is today.

#### Scenario: Format check after the setup

- **WHEN** the repository's Prettier check passed before the setup
- **THEN** it passes for the new configuration file

### Requirement: Apps and packages that use the SDK

The setup SHALL list the workspace's existing member packages, except the generated packages, and add the SDK to the `dependencies` of those the user picks. Picking none SHALL be allowed. No other `package.json` SHALL be edited.

#### Scenario: One app picked

- **WHEN** the user picks `apps/docs` for `@specemit/petstore`
- **THEN** only `apps/docs/package.json` gains the dependency and the rest of that file is unchanged

#### Scenario: Nothing picked

- **WHEN** the user picks no package
- **THEN** the SDK is still generated and added to the workspace

#### Scenario: Dependency already correct

- **WHEN** a picked package already lists the SDK in the correct form
- **THEN** that file is not changed

#### Scenario: Dependency already different

- **WHEN** a picked package already lists the same name with another version or in another dependency group
- **THEN** `init` asks before replacing it, and leaves it as it is when the user says no

### Requirement: Dependency form per package manager

The setup SHALL write the dependency as `workspace:*` for pnpm, Bun and Yarn 2 or later, and as `*` for npm and Yarn 1.

#### Scenario: npm workspace

- **WHEN** the monorepo uses npm
- **THEN** the dependency is written as `*`

#### Scenario: pnpm workspace

- **WHEN** the monorepo uses pnpm
- **THEN** the dependency is written as `workspace:*`

### Requirement: Install question

The setup SHALL ask whether to install and, on yes, run the monorepo's own package manager at the root after all files are written. It SHALL NOT install without a yes.

#### Scenario: Install accepted

- **WHEN** the user accepts in a Bun monorepo
- **THEN** `bun install` runs at the root after the files are written

#### Scenario: Install declined

- **WHEN** the user declines
- **THEN** nothing is installed and the closing message shows the install command

#### Scenario: Install fails

- **WHEN** the package manager is missing or exits with an error
- **THEN** the written files are kept, the error and the command to retry are shown, and `init` exits with code 1

### Requirement: Nothing is written before the answers are complete

The setup SHALL ask every question and generate all selected targets in memory before it writes, edits or installs anything.

#### Scenario: Cancelled prompt

- **WHEN** the user cancels any question
- **THEN** no file is created or changed and `init` exits with code 130

#### Scenario: Generation fails

- **WHEN** a selected target cannot be generated or a file to be written already exists and is not Specemit's
- **THEN** no file is created or changed and `init` exits with the code `generate` uses for that failure

#### Scenario: A write fails partway

- **WHEN** a file cannot be written after others were
- **THEN** `init` names the file that failed and the files already changed, does not install, and exits with an error

#### Scenario: Dry run

- **WHEN** the setup runs with `--dry-run`
- **THEN** it lists the files it would create or edit, changes nothing and does not install

### Requirement: TypeScript limit is stated

After a setup that generated a TypeScript SDK, the closing message SHALL say that the package is TypeScript source and that an app using it needs a bundler, or a runtime that loads TypeScript such as Bun or `jiti`, and `moduleResolution: bundler`.

#### Scenario: Closing message

- **WHEN** the setup finishes with a TypeScript SDK
- **THEN** the message names both needs: a bundler or such a runtime, and `moduleResolution: bundler`

### Requirement: Running init again

Running `init` again SHALL NOT add a second API to the configuration. It SHALL reuse the saved answers, including the package names, and update the same packages.

#### Scenario: Second run

- **WHEN** the setup runs again with the same answers and the user agrees to replace the configuration file
- **THEN** the workspace entries and the dependencies are not duplicated and the packages' own names are not reported as taken

#### Scenario: Name is kept

- **WHEN** the setup runs again and the configuration names the packages
- **THEN** the package names are not asked for and the apps that use it keep working

#### Scenario: Generated packages are not listed

- **WHEN** the setup runs again and lists the packages that can use the SDK
- **THEN** the SDK and MCP packages are not in the list

#### Scenario: Configuration is kept

- **WHEN** the user declines to replace the existing configuration file
- **THEN** no file is changed and nothing is installed
