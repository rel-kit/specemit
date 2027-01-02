# Specemit

Specemit turns an OpenAPI specification into things you can ship: a TypeScript SDK, Markdown documentation, an offline Scalar API reference, a Postman collection and an MCP server. It is a command-line tool, `specemit`, that runs on Node.js and Bun, on your machine or in CI, and writes everything into one folder you own and version yourself. Nothing is uploaded and no account is needed.

The specification can be a file, an `http(s)` URL or stdin, in JSON or YAML: Swagger 2.0, OpenAPI 3.0 and 3.1, and Postman v2.x collections. This repository holds the CLI (`packages/cli`), the generators behind it, the developer guide (`apps/guide`) and the Specemit website (`apps/docs`).

## Install and first run

Run the CLI with Node.js 22.19 or newer, or Bun 1.3.10 or newer:

```sh
npx specemit generate ./openapi.yaml
```

To run it from a checkout instead, build it first. This is the same program, with the same commands and options:

```sh
bun install --frozen-lockfile
bun run --cwd packages/cli build
node packages/cli/dist/bin.js --version
bun packages/cli/dist/bin.js --version
```

Check a specification, then generate every output from the Petstore fixture into a folder (`build/` is git-ignored):

```sh
node packages/cli/dist/bin.js inspect packages/sdk-generator/fixtures/petstore-v3.json
node packages/cli/dist/bin.js generate packages/sdk-generator/fixtures/petstore-v3.json -t sdk -t docs -t scalar -t postman -t mcp --yes -o build/specemit-demo
```

Run `node packages/cli/dist/bin.js` with no arguments in a terminal for the interactive flow: it asks where the specification is, which outputs you want and where to write them, then offers to save the answers to `specemit.config.ts`. Flags and the config file give the same result without a terminal, for scripts and CI. Serve everything you generated as one read-only site (Docs, API Reference, Scalar, MCP, Postman) with `preview`:

```sh
node packages/cli/dist/bin.js preview build/specemit-demo
```

## Commands

| Command                                | What it does                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| `specemit` (no arguments)              | The interactive flow in a terminal; without one it needs a config file or `<spec>` |
| `specemit init`                        | Write `specemit.config.ts` from your answers; in a monorepo, also set up the SDK   |
| `specemit inspect <spec>`              | Validate a specification and report its title, version, operations and diagnostics |
| `specemit convert <spec>`              | Write the normalized OpenAPI 3.1 document as JSON, YAML or both                    |
| `specemit generate <spec> -t <target>` | Generate several targets from one specification, in one run                        |
| `specemit sdk <spec>`                  | Generate a TypeScript SDK client (fetch, axios and more)                           |
| `specemit docs <spec>`                 | Generate Markdown API documentation                                                |
| `specemit scalar <spec>`               | Generate an offline Scalar API reference                                           |
| `specemit postman <spec>`              | Generate a Postman collection                                                      |
| `specemit postman sync <spec>`         | Update an existing collection in place from a changed specification                |
| `specemit mcp <spec>`                  | Generate an MCP server project                                                     |
| `specemit mcp serve <spec>`            | Serve the MCP tools over HTTP without writing a project                            |
| `specemit schema <file>`               | Convert a JSON Schema file to Zod and/or TypeScript types                          |
| `specemit preview [folder]`            | Serve one view-only site for every generated target                                |

Every command takes `--help`. `packages/cli/README.md` documents each command and option, the shared options (`--out`, `--header`, `--dry-run`, `--force`, `--json`, `--yes`, `--verify`), the configuration file and the exit codes (0, 1, 2, 3, 130).

## Where the output goes

All output goes beneath one folder, `./specemit` by default or the one you pass with `--out` (or `out` in the config file), with one subfolder per target: `sdk/`, `docs/`, `scalar/`, `postman/`, `mcp/` and `openapi/` (from `convert`). `specemit.manifest.json` at the folder root records the CLI version, the source and its SHA-256 hashes, the API title and version, and every file of every target with its hash. It has no timestamps or machine paths, so running the same command again gives identical bytes and version control shows no change. A re-run replaces only the files the manifest lists, restores generated files you edited or deleted, and stops (exit 2) when a target folder holds a file Specemit does not own, unless you pass `--force`. `--dry-run` prints what would change and writes nothing.

## Developer guide

`apps/guide` is the developer guide: a Blume site of task guides (where to start, inputs, each output, configuration, the manifest and CI, troubleshooting) that documents every command and option. Serve it locally on port 4500, or run its full check (typecheck, link validation, the command-coverage test and a build; the build downloads the theme fonts, so it needs network access):

```sh
bun run --cwd apps/guide dev
bun run --cwd apps/guide check
```

The website links to the published guide through `NEXT_PUBLIC_GUIDE_URL` (an absolute `http(s)` URL, inlined at build time; unset hides every guide link). See `.env.example`.

## Repository layout

Applications live under `apps/*`; shared packages live under `packages/*`. Applications can depend on shared packages through `workspace:*`, but not on other applications, and shared packages must not import from `apps/*`.

| Workspace                               | Path                                   | Responsibility                                                                                                                                   |
| --------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `specemit`                              | `packages/cli`                         | The published command-line package: commands, prompts, config file, output writer and manifest, preview. Built with tsup into `dist/` (`bin.js`) |
| `@specemit/guide`                       | `apps/guide`                           | The Blume developer guide                                                                                                                        |
| `@specemit/docs`                        | `apps/docs`                            | Next.js website: the CLI landing page, built as a static export (`apps/docs/out`) for Cloudflare Pages                                           |
| `@specemit/ui`                          | `packages/ui`                          | Shared shadcn/ui-compatible components, utilities and styles                                                                                     |
| `@specemit/preview-viewer`              | `packages/preview-viewer`              | The site `specemit preview` serves (Vite, React, Fumadocs UI); built into the CLI package                                                        |
| `@specemit/sdk-generator`               | `packages/sdk-generator`               | Generator entry points, fixtures (`fixtures/`) and the generator test suites                                                                     |
| `@specemit/sdk-generator-core`          | `packages/sdk-generator-core`          | Effect runtime, OpenAPI compiler and the SDK and docs rendering pipeline                                                                         |
| `@specemit/sdk-generator-specification` | `packages/sdk-generator-specification` | Specification parsing, validation, canonicalization and the 3.1 upgrade                                                                          |
| `@specemit/sdk-generator-templates`     | `packages/sdk-generator-templates`     | TypeScript Handlebars template package for the SDK                                                                                               |
| `@specemit/sdk-generator-scalar`        | `packages/sdk-generator-scalar`        | Offline Scalar reference generation                                                                                                              |
| `@specemit/sdk-generator-postman`       | `packages/sdk-generator-postman`       | Postman collection export and sync                                                                                                               |
| `@specemit/sdk-generator-mcp`           | `packages/sdk-generator-mcp`           | MCP server project generation                                                                                                                    |
| `@specemit/sdk-generator-config`        | `packages/sdk-generator-config`        | Generator configuration types and loading                                                                                                        |
| `@specemit/sdk-generator-shared`        | `packages/sdk-generator-shared`        | Shared contracts: canonical types, asset lookup, view derivations, JSON Schema conversion                                                        |

`scripts/` holds repository tooling (package verification, preview media, artifact checks), `tests/` the repository-level suites (`migration`, `ui`, `guide`) and `openspec/` the change specifications, including `openspec/changes/archive/2026-11-24-add-specemit-cli/` for the CLI.

## Development

Use Bun as the package manager and runtime. Run targeted checks first, then the full check.

| Command                            | Purpose                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `bun install --frozen-lockfile`    | Install root and workspace dependencies exactly as `bun.lock` records them.                                                                |
| `bun run --cwd packages/cli build` | Build the CLI into `packages/cli/dist` (`bin.js` and `dist/assets`).                                                                       |
| `bun run --cwd packages/cli test`  | Run the CLI specs (vitest): every command, the exit codes, determinism and the Node and Bun subprocess runs.                               |
| `bun run verify:cli-package`       | Pack the CLI, install the tarball into an empty project with npm and run every target under Node and Bun (needs network; never publishes). |
| `bun run --cwd apps/guide check`   | Typecheck, validate and build the guide and run its command-coverage test.                                                                 |
| `bun test tests/migration`         | Verify workspace layout, product identity and dependency direction.                                                                        |
| `bun test tests/guide tests/ui`    | Verify the guide covers every CLI command and option, and the landing page, its commands and its media.                                    |
| `bun run typecheck`                | Typecheck every workspace through Turborepo.                                                                                               |
| `bun run konsistent`               | Verify the workspace structure rules in `konsistent.json`.                                                                                 |
| `bun run check`                    | Run the structure checks, every workspace `check` (typecheck, tests, builds) and the root migration tests.                                 |
| `bunx knip --no-exit-code`         | Print a read-only report of unused files, exports and dependencies.                                                                        |

Do not run `bun run knip`: that script runs knip with `--fix --allow-remove-files` and deletes files.

CI (`.github/workflows/artifacts.yml`) runs the structure check, typecheck, the artifact and repository suites, the CLI specs, the guide check, the packed-CLI verification, the generated-output checks and the static export build of the website on Node 22 and Bun 1.3.10.

### The website

`apps/docs` is the CLI landing page and nothing else: one page at `/`, a not-found page and static media. It has no API routes, server code, feature flags or secrets. `next build` writes a static export to `apps/docs/out` (`index.html`, `404.html`, `_next/` and the files under `public/`), which is what Cloudflare Pages serves at `www.specemit.dev`.

```sh
bun run --filter @specemit/docs dev
```

serves the page with hot reload on port `3001`. To build and serve the static export instead:

```sh
bun run --cwd apps/docs build
PORT=3010 bun run --cwd apps/docs start
```

The only build-time setting is `NEXT_PUBLIC_GUIDE_URL` (see `.env.example`); `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_CLARITY_PROJECT_ID` are optional and have defaults. `bun run deploy:site` builds the export and uploads `apps/docs/out` to the Cloudflare Pages project `specemit` with Wrangler.

Stop any service you start before finishing. If a port was occupied before your verification run, record it as pre-existing and do not terminate it unless you started the process.

## Releases and deployment

Both run on their own once CI passes on `main`.

**Releases** (`.github/workflows/release.yml`). Add a changeset with `bun run changeset` to any pull request that users of the CLI will notice. After it merges, automation opens or updates the "chore: release specemit" pull request, which bumps the version and writes `packages/cli/CHANGELOG.md`. Merging that pull request publishes `specemit` to npm and creates the matching GitHub release. npm trusted publishing is used, so there is no npm token.

**Website** (`.github/workflows/deploy-site.yml`). Every commit on `main` deploys to the Cloudflare Pages project `specemit`, using the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets. Run the workflow by hand to redeploy.

## Generated Output Review Policy

Generated SDK output and normalized schemas are not reviewable unless their source is named. Any retained generated sample must include:

- source fixture or contract
- generator path
- exact command
- retained output path
- reviewer evidence
- cleanup status

Opaque bulk generated output should stay ignored or be removed before review.

## Generator Packages

The CLI is a thin composition over the generator packages; it does not duplicate generation logic. `packages/sdk-generator` keeps the generator entry points, the fixtures (`packages/sdk-generator/fixtures/`, such as `petstore-v3.json`) and its own suites; the responsibilities of the `@specemit/sdk-generator-*` packages are in the layout table above. The generators run on Node and on Bun, and look up their templates and assets through the `AssetLocator` service in `@specemit/sdk-generator-shared`, so the bundled CLI can ship them in `dist/assets`. See `packages/sdk-generator/README.md` for package-specific commands, architecture and traceability details.
