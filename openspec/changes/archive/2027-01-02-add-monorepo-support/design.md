# Design

## Context

See proposal.md for motivation. What shapes the approach:

- `commands/init.ts` asks for the input, targets and output folder, then writes the config. It never loads the specification.
- `SpecSource.load` already reads OpenAPI, Swagger and Postman input, and asks for a header when a URL is protected.
- `SdkTarget.plan` generates in memory, and `OutputWriter.commit` writes the plan, checks ownership and supports `dryRun`.
- Targets always land in `<out>/<target>`. The writer, the manifest and the preview rely on that. `postman sync` does not: it takes its file from `--collection` or the config.
- The MCP project holds its own SDK copy, generated from a projection of the operations (`generateMcpSdk`): credentials are removed from inputs, names follow the tools, and uploads become base64. Its client is always `fetch`.
- `Prompter.multiselect` requires at least one choice (`prompter.clack.ts`).
- Package name normalization is private to `sdk-generator-core` (`generate/packageJson.ts`).
- The SDK's default entry point is `./index.ts`, with imports that have no file extension.
- CLI code uses Effect services, and prompts go through `Prompter`.

## Goals / Non-Goals

**Goals:**

- Reuse the existing load, plan and commit steps, so `init` writes what `generate` writes.
- Keep the default layout byte-identical.
- Keep today's `init` path unchanged when the setup does not apply.

**Non-Goals:**

- Undoing files already written when a later write or the install fails.

## Decisions

### 1. A `Workspace` service holds everything about the monorepo

`packages/cli/src/services/workspace.service.ts` reads the root and returns its package manager, workspace entries, member packages (folder, name, `package.json` path) and whether `turbo.json` or `nx.json` exists. It also reports the conventions the generated packages follow (decision 15), and adds a workspace entry and a dependency.

It looks only at the working directory. The package manager is decided first (decision 2), and then only its own file is read and edited: `packages` in `pnpm-workspace.yaml` for pnpm, `workspaces` in `package.json` (array, or an object with `packages`) for npm, Yarn and Bun. In the review's tests, an entry added to a leftover `pnpm-workspace.yaml` in a Bun or npm repository made the install fail, and pnpm ignores `workspaces`. Members are folders that match the entries, exclusions included, and have a `package.json` with a name. `node_modules` is skipped. No members means no monorepo.

Turbo, Nx and Lerna need no handling of their own because linking is done by the package manager. Turbo and Nx only appear in the question. Nx projects without a `package.json` are not listed because they have nowhere to put a dependency.

### 2. Package manager and version

The order is `packageManager` in the root `package.json`, then the lockfile, then `pnpm-workspace.yaml` for pnpm, then npm. Yarn 1 and later Yarn need different dependency forms: without a `packageManager` version, a `yarn.lock` containing `__metadata:` or a `.yarnrc.yml` means Yarn 2 or later.

`workspace:*` for all was rejected: in the review's test installs npm failed with `EUNSUPPORTEDPROTOCOL` and Yarn 1 looked for the package on the registry. `*` for all was rejected because it failed on pnpm. `workspace:*` installed and type-checked on Yarn 4 in both Plug'n'Play and `node_modules` mode.

### 3. Question order

Setup, input (then load), targets, package folders, package names, apps, install. Loading right after the input means a bad specification fails early and its title can fill in the folder. The package name then comes from the chosen folder. When the user declines the setup, the specification is not loaded, as today. Flags and saved answers, including the package name, still skip their questions.

### 4. Names

The suggested SDK folder name is the slug of the title without the words `swagger`, `openapi`, `postman` and `collection` and without version numbers, so "Swagger Petstore - OpenAPI 3.0" becomes `petstore`. When nothing is left it is `api`. The second part of the package name is the last part of the chosen folder, so the two always agree. `generate` and `sdk` keep their current default name. When the root has no name, the folder's name is used.

The generator normalizes package names with a private function in `sdk-generator-core`. It is exported, unchanged, and `init` applies it before the name-taken check and saves the normalized names as `sdk.packageName` and `mcp.packageName`. The app's dependency then always matches the generated `package.json`.

A saved name is used without asking, unless another package has it. Renaming it would leave the apps with a dependency that no longer exists, and the install would fail. The name-taken check and the list of apps both leave out the generated packages' own folders. When `@<scope>/mcp` or its folder belongs to something else, such as a second API's server, `init` asks for another.

### 5. Folders and workspace entries

The suggested parent folder is `packages` when the workspace has `packages/*`. Otherwise it is the folder of the `<folder>/*` entry, other than `apps/*`, with the most members, such as `libs`. Without one it is `packages`.

`packages/*` covers both package folders, so most monorepos need no edit. When nothing covers a folder, the setup adds exactly that folder, because a wide entry could pull in folders the user did not mean.

### 6. Editing files in place

`package.json` is edited with `jsonc-parser` and `pnpm-workspace.yaml` with the `yaml` document API, both already CLI dependencies, so comments, order and indentation stay. Entries are matched with `picomatch`, a new dependency: Node's built-in matcher is not used because the CLI must behave the same under Bun.

### 7. Consent

Each effect follows an answer: the setup question covers generating and the workspace entries, the list covers the chosen `package.json` files, and the install question covers the install.

### 8. Write order

After the last answer and the config-replacement question: plan every selected target, run both commits with `dryRun` to find conflicts, and prepare every edit in memory. Then write the SDK package, the MCP package, the config, the workspace entry and the app files, and install. A failure leaves files that are each complete, and a second run finishes the rest.

### 9. Running the install

The package manager runs at the root through Effect's process service, with fixed arguments and no shell. Its output is shown to the user. A missing command and a non-zero exit become one tagged error with exit code 1.

### 10. A local test with one real project per supported kind

`bun run test:monorepos` follows `test:real-world`: a Bun script at the root with its program in a folder beside it, run by hand and not in CI. The kinds are Bun with Turbo, pnpm, npm, Yarn 1, Yarn 4, Nx and Lerna, one at a time to keep memory use low. Nx and Lerna use npm workspaces.

For each kind the script creates a project in a temporary folder with pinned tool versions, runs the freshly built CLI's `init` with `sdk` and `mcp` selected, installs, type-checks and builds a small app, and runs the built app under Node. The project's own commands (install, frozen install, lint, type check, build and format check) run before and after the setup, and each one that passed before must pass after. The pnpm project uses pnpm 11 or later and also has a Vite app with Vite's strict TypeScript settings, since those two broke in the trial. The app makes one SDK call to a server on a free local port. Then the script starts the MCP package and makes one tool call to the same server. Everything is removed at the end, also after a failure.

The setup exists only in a terminal, so the script runs the CLI in a pseudo-terminal with `CI` unset and answers each question when its text appears. Bun's built-in terminal support was tried for this and works with a Node process. Scripted prompts inside the test process were rejected here because they would skip the real prompts; the specs in group 5 already use them.

Repositories that must be left alone need no install, so they are covered by the workspace service's specs.

### 11. The layout is saved in the configuration

`layout: "monorepo"` is a configuration value, not something detected on each run, so `generate` gives the same result everywhere. `out` keeps its meaning as the main output folder and is the SDK package folder; `--out` overrides only that. `mcp.out` is new because the MCP package sits beside the SDK, not in it. The package manager is not saved: the commands read it from the repository through the workspace service, since it decides the MCP package's start scripts and the form of its SDK dependency.

`--json` keeps `outDir` and `manifest` for the SDK package and adds `packages`, a list with the folder and manifest of each package, only in this layout.

One function maps a target to its root folder and planned paths for a layout. The writer, the manifest and the preview use it in place of joining `<out>/<target>`. In the default layout it returns today's paths.

Each package has its own manifest. A manifest in the new layout has `layout: "monorepo"`, and its file paths are relative to the package folder. The key is absent otherwise, so existing manifests stay byte-identical.

### 12. Ownership in packages

The default layout refuses any unknown file in a target folder. A package also holds `node_modules`, tests and the user's own modules, so that rule cannot apply. In the monorepo layout a conflict is a planned path that exists and is not in the manifest. Other files are never listed or read. This also settles `node_modules` created by an install.

Generated files are still restored on a re-run, except `package.json`. Users bump versions and add scripts there, and putting an old version back breaks a frozen install. When it exists, values in it are never changed and only missing entries are added. The run reports every generated entry whose value differs, such as a dependency version, or `exports` after a switch to JavaScript.

When the configuration names the package differently from its `package.json`, the run stops and names each workspace `package.json` that still has the old name. It also stops when the MCP package still depends on the SDK name recorded in the manifest and that name is no longer used. Renaming only one of them would make the next install fail, and changing them would overwrite the user's values. If an entry was added, the run says that an install is needed. An entry the user deleted comes back, because it cannot be told apart from a new one.

The manifest records the hash of the file as written. `--force` replaces an unlisted file that is in the way, but never a `package.json`, because that would take over someone else's package.

### 13. SDK package shape

The generator moves every source file under `src/` unchanged, so relative imports inside it stay valid, including generated tests. `package.json`, `tsconfig.json` and the README are written for the package, and the Markdown pages move to `references/sdk/` with their links rewritten. Examples in them import from the package name instead of `./index`.

Every TypeScript file of the SDK starts with `// @ts-nocheck`. Apps check the source with their own rules, and the trial's SDK broke `noUnusedLocals`, `erasableSyntaxOnly` and `exactOptionalPropertyTypes`, the first two of which Vite turns on. Types still reach the app, so wrong calls are reported there. Fixing each rule in the generator was rejected because new rules keep appearing. The cost is that errors inside SDK files, including in code the user edits, no longer show. The generator exports a function that adds the line, and the CLI applies it after formatting and after `--verify`, which checks the files with an empty line in its place so that line numbers stay right.

The SDK's `reference/` pages are the same pages as the `docs` target's. The `docs` target gets the SDK package name in this layout, so its examples import the package too. The SDK's `reference/` pages are left out when `docs` is part of the run, the configuration or the manifest.

`exports` maps `.` to `./src/index.ts`, or to `./src/index.js` with its generated types for a JavaScript SDK, and adds subpaths for the client, core and resource modules, because the MCP tools need each resource's schemas and the entry point does not export them.

A build to `dist/` was rejected. Both packages are private, and a build would have to run after every generate before any app could use the result.

### 14. MCP on top of the SDK package

The MCP generator compares its projected SDK with the public SDK, resource by resource, looking only at the operations exposed as tools: method names, input and output schemas and the request each method makes. Order is ignored. When a resource matches, its tools extend the class from the SDK package. When it does not, that resource alone is generated in the MCP package's `src/resources/`, on top of the SDK package's client and base class.

This was tried by hand with the Petstore fixture, where every resource matched. The two packages installed, type-checked with `moduleResolution: bundler`, listed all 19 tools and completed a call under Bun, `tsx` and `jiti`. Running with plain `node` failed because the imports do not name `.ts` files. Specifications with credentials in parameters or file uploads were not tried; task 3.3 covers them.

Always generating the MCP package's own resources was rejected because it keeps the duplication this layout removes. Always using the SDK's was rejected because tools would then ask the model for credentials.

Outside Bun the package starts with `jiti`. `tsx` was rejected: it brings in `esbuild`, whose install script makes `pnpm install` exit with code 1 on pnpm 11 and 12 and breaks every script of the repository until the user changes the pnpm settings. `jiti` has no install script and passed a normal and a frozen install.

The start command is `node --env-file-if-exists=.env --import jiti/register src/index.ts`. Plain `jiti` ignores the package's `.env`, while Bun loads it, so in the trial the configured port was not used. The option needs Node 22.9, which becomes the package's minimum in this layout. Without a `.env`, Node prints a notice to stderr, which does not disturb stdio clients.

The package has `start` and `start:stdio` but no `dev` script. `turbo dev` would start it with the apps, and when its port is taken Turbo stops the apps too.

The MCP client code is `fetch` and TypeScript, so other SDK clients and JavaScript output are refused in this layout. The Dockerfile installs from its own folder, where the SDK package does not exist, so that option is refused too.

### 15. Following the repository's conventions

The workspace service reports these, and the generators get them as options. They decide only what goes into a `package.json` that does not exist yet or lacks the entry.

- Type check: the script name most members use for a command that runs `tsc`. When no member has one, the packages get none.
- TypeScript: the version most members use, copied as written, also when it is a `catalog:` reference. Without any, the generator's own.
- Prettier: used when the root depends on it or has its configuration. Each package then gets a `.prettierrc` with the options the output is formatted with. Without it, 49 generated files failed the example's format check. With `--no-format`, or another formatter than Prettier, no `.prettierrc` is written.

The setup formats `specemit.config.ts` with the repository's own Prettier options. If they cannot be loaded, the file is written as today.

Shared TypeScript and ESLint configurations are not used: the example's shared tsconfig gave 114 errors, and its lint rules are written for the repository's own code. No lint script is added and `turbo.json` needs no edit.

### 16. Scalar without its project files

Scalar output is a small project with its own `package.json`. Under an entry such as `packages/**` it would become a workspace package. In this layout its `package.json`, `tsconfig.json`, server and the README that explains them are left out after the type check has run. `specemit preview` shows it with its own page.

### 17. Commands shown in the preview

The preview's MCP view shows how to install and start the project, with `<out>/mcp` and `bun run build`. In this layout it shows the MCP package's folder, the repository's package manager and the `start` scripts, and no build.

## Risks / Trade-offs

- [`init` edits files the user wrote] → Only after an answer, only the needed line, and version control shows the difference.
- [An app on plain Node cannot load the TypeScript SDK, and one with `moduleResolution: nodenext` fails type-checking even with a bundler] → The closing message and the guide name both needs.
- [A `package.json` keeps an old dependency version after a CLI update] → The run reports the version it needs.
- [A root `prettier --check .` still fails on `openapi.json` and on Scalar's bundled `scalar.js`] → Documented, with the ignore entries to add.
- [A repository that lints every file from the root reports errors in generated files] → Documented, with the folders to exclude.
- [Running only `specemit sdk` after an API change leaves the MCP package behind] → `specemit mcp` refuses an SDK from another specification, and the guide recommends `generate`.
- [An older CLI reads a manifest with `layout`] → It would look in the wrong folders, so the guide says to use one CLI version per repository.
- [The wrong package manager is guessed when several lockfiles exist] → `packageManager` wins, and the first question names the one found so the user can decline.
- [An install runs package scripts] → It is the monorepo's own install and needs a yes.
- [The local test is not run and a kind breaks unnoticed] → `AGENTS.md` says which changes call for it.
- [A Bazel repository that also has a package workspace is still detected] → The package setup works there, but Bazel is not supported and its build files are not updated.
- [`init` in a package folder finds no workspace] → It behaves as today; the guide says to run the setup from the root.
