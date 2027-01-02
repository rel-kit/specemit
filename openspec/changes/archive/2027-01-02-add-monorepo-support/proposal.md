# Proposal

## Why

In a monorepo, turning a specification into a package other apps can import takes manual work today: choosing a scoped name, adding the folder to the workspace, adding the dependency to each app and installing. `specemit init` can do all of it, because it is already where the user answers these questions.

## What Changes

In a terminal at the root of a monorepo, `specemit init`:

1. Detects the monorepo and asks whether to set up for it. See Supported monorepos below.
2. Proposes the SDK package name as `@<monorepo>/<name>`, for example `@specemit/petstore`. The second part is the name of the package folder, which `init` suggests from the title of the specification or Postman collection, so it reads the input first.
3. Lists the existing apps and packages and asks which ones get the new package.
4. Asks whether to install.

To make this work, `init` in this mode also:

- Generates every selected target, which it does not do today.
- Uses a new output layout and saves it in the configuration, so `generate`, `sdk`, `mcp`, `preview` and the other commands follow it.
- Adds a package folder to the workspace only when no entry covers it. The usual `packages/*` already does. A repository that keeps its packages elsewhere, such as `libs/*`, is offered that folder.
- Follows the repository's conventions in the new packages: scope, type-check script, TypeScript version and Prettier. It does not touch shared configuration, `turbo.json` or package manager settings.
- Keeps the user's changes to the `package.json` of the generated packages when generating again.
- Adds the dependency to the chosen `package.json` files in the form the package manager accepts: `workspace:*` for pnpm, Bun and Yarn 2 or later, `*` for npm and Yarn 1.
- Tells the user that the default SDK is TypeScript source, so an app that uses it needs a bundler, or a runtime such as Bun or `jiti`, and `moduleResolution: bundler`.
- Handles cancelled prompts, a failed install, a name that is taken and an app that already has the dependency.

### Structure

```text
packages/
  petstore/                 package @specemit/petstore
    package.json
    tsconfig.json
    README.md
    specemit.manifest.json
    src/
      index.ts  client.ts  schemas.gen.ts
      core/
      resources/
      types/
    references/
      sdk/                  the SDK's own Markdown pages
      docs/  openapi/  postman/  scalar/
  mcp/                      package @specemit/mcp, uses @specemit/petstore
    package.json
    tsconfig.json
    README.md
    specemit.manifest.json
    src/
      index.ts  server.ts
      mcp/
      tools/
      utils/
```

Only selected targets appear. Both packages are private and run from source, with no build. Outside Bun the MCP package starts with `jiti`. It imports the SDK package where it holds a full copy of the SDK today. Users can keep their own files in both packages.

When the repository uses Prettier, each package also has a `.prettierrc`. SDK files start with `// @ts-nocheck`, so an app's stricter TypeScript rules do not fail on them; errors inside SDK files are then only found by `--verify`.

Limits of this layout: MCP needs the TypeScript SDK with the `fetch` client, and its Dockerfile option is not available.

### Supported monorepos

A repository counts when its package manager has a package workspace with at least one member package.

| Kind                                                          | Supported                                                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| pnpm, npm, Yarn and Bun workspaces                            | Yes                                                                                                                 |
| Turbo                                                         | Yes, it always uses one of those workspaces                                                                         |
| Nx                                                            | Yes with a package workspace; projects without their own `package.json` are not listed. No with tsconfig paths only |
| Lerna                                                         | Yes with a package workspace. No with `lerna.json` only                                                             |
| Rush, Bazel, Deno workspaces, repositories in other languages | No                                                                                                                  |

Without a terminal, outside a supported monorepo, or when the user declines, `init` behaves as it does today.

Out of scope, left for later changes: several APIs in one configuration file, `--project`, finding the root configuration from a package folder, and shared dependency versions (catalogs), apart from copying a `catalog:` TypeScript version that the other packages use. Running `init` again therefore does not add a second API.

## Capabilities

### New Capabilities

- `monorepo-setup`: detecting a monorepo and setting up the generated packages in it with `init`.
- `monorepo-layout`: the output structure inside a monorepo and how the commands use it.

### Modified Capabilities

- `specemit-cli`: `init` generates the selected targets when the user accepts the monorepo setup and selects `sdk` or `mcp`.
- `cli-output-manifest`: the monorepo layout writes to two package folders and leaves the user's own files and `package.json` changes in them alone.

## Impact

- `packages/cli`: `init`, a workspace service, the config schema, the output writer, the manifest, all target commands, `preview`, the prompter (a multi-choice question that accepts no choice), README.
- `packages/sdk-generator-core`: its package name normalization, private today, is exported for `init` to use, and it gains an option for the package structure. Default output does not change.
- `packages/preview-viewer`: the MCP view's first step no longer says to build when there is no build.
- `packages/sdk-generator-core` gets `typescript-7` as a dev dependency for tests.
- `packages/sdk-generator-scalar`: an option to leave out the project files. Default output does not change.
- `packages/sdk-generator-mcp`: an option to build on an SDK package. Default output does not change. It gets `jiti` as a dev dependency for tests.
- `init` can now edit the workspace file and existing `package.json` files and run the package manager, always after the user agrees.
- `apps/guide`: first run, configuration, SDK, MCP, preview, output and versioning, and troubleshooting pages. Root `README.md`: the `init` row.
- The root `bun-types` moves to the version `packages/cli` already uses.
- A new local test, `bun run test:monorepos`, creates a real project for each supported kind, runs the whole setup in it and checks that the project's own commands still pass. It is not part of CI. `AGENTS.md` notes how and when to run it.
- New CLI dependency for matching workspace globs.
- The configuration gains `layout`, `mcp.out` and `mcp.packageName`, and the manifest gains an optional `layout`. Without the layout, generated files and the manifest do not change.
