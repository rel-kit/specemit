# Proposal

## Why

Specemit's generators (SDK, docs, Scalar, Postman, MCP) are reachable only through the hosted upload flow: a file is uploaded on the landing page, a background worker generates the outputs, and a cloud viewer shows, edits and shares them. Developers cannot run Specemit against a local file or a URL, cannot use it in CI, and do not own the result. The generators are already pure, storage-free Effect programs, so the product can become a command-line tool whose output lives in the user's repository.

## What Changes

- Add a published `specemit` command-line package that runs on Node and Bun and exposes every existing OpenAPI capability as a command: `generate`, `sdk`, `docs`, `scalar`, `postman`, `postman sync`, `mcp`, `mcp serve`, `convert`, `inspect`, `schema`, `init`, and `preview`.
- Accept the specification as a file path, an `http(s)` URL, or stdin, in JSON or YAML, for Swagger 2.0, OpenAPI 3.0/3.1 and Postman v2.x collections.
- Add an interactive mode built on `@clack/prompts`: running `specemit` with missing answers asks for the spec location, the outputs and the output folder. Flags and a `specemit.config.ts` file give the same result without prompts for scripts and CI.
- Write all output to one user-chosen folder with a `specemit.manifest.json` that records the source hashes, API version, CLI version and every file per target. The user versions it themselves; nothing is stored in a cloud project.
- Emit the documentation output as Blume-ready Markdown/MDX, and add `specemit preview`, which finds the config and manifest and serves one view-only site with Docs, API Reference, SDK, Scalar, MCP and Postman/OpenAPI views — the same views the hosted viewer has today, without editing, sharing, publishing, AI chat, upload or analytics.
- Make the generator runtime work on Node as well as Bun, and make its template and asset lookups relocatable so the CLI can ship as a built package.
- Hide the hosted upload flow, hosted viewer and background worker behind feature flags that default to off. With the flags on, the existing cloud behaviour is unchanged.
- **BREAKING** Rewrite the landing page around CLI commands. The upload entry point, curated demo entry point and remembered-docs messaging are no longer shown by default.
- Add a Blume developer guide site that tells developers where to start and documents every command inside the guide for the task it serves, with no separate reference section.
- Show what the generated output looks like with reproducible screenshots and one short video on the landing page and in the guide.
- Deferred: publishing to npm, standalone binaries, an stdio transport for `mcp serve`, and removing the cloud code paths.

## Capabilities

### New Capabilities

- `specemit-cli`: the command surface, specification inputs, interactive prompting, configuration file, shared and per-target options, exit codes, and Node/Bun runtime support of the `specemit` command.
- `cli-output-manifest`: the on-disk output layout, the manifest, deterministic re-generation, and the rule that the CLI only replaces files it owns.
- `cli-docs-preview`: the Blume-ready documentation output and the unified, view-only local preview of every generated target.
- `cloud-feature-flags`: the flags that hide or enable the hosted upload flow, hosted viewer and background worker.
- `developer-guide-site`: the Blume guide that onboards developers and documents every CLI command within task guides, including output previews.

### Modified Capabilities

- `sdk-generator-effect-runtime`: add requirements that generation runs on Node as well as Bun and that generator templates and assets resolve from a relocated location.
- `specemit-product-identity`: the active workspace set gains the unscoped published `specemit` CLI package and the guide workspace, and the landing page requirement changes from upload-centred to CLI-centred discovery.

## Impact

- New workspaces: `packages/cli` (npm name `specemit`, first package with a `bin` and a real build) and `apps/guide` (Blume). Both are registered in `tsconfig.json`, `knip.json`, `konsistent` checks and `tests/migration/dependency-direction.test.ts`.
- Generator packages: `packages/sdk-generator-core` (`effect-core/GeneratorRuntime.ts`, `artifact-workflows/verification.ts`), `packages/sdk-generator-templates`, `packages/sdk-generator-mcp`, `packages/sdk-generator-scalar`, `packages/sdk-generator-shared`. Existing exports keep working for the docs app.
- Docs app: `apps/docs/app/page.tsx`, `apps/docs/app/upload-demo/production-landing.tsx`, `apps/docs/app/components/landing/*`, `packages/ui/src/components/hero-section-1.tsx`, a new feature-flag module, gating in the cloud pages and route handlers, and `apps/docs/server/artifact-worker.ts`.
- New dependencies: `@clack/prompts`, `@effect/platform-node@4.0.1`, `tsup` (build), `blume` (guide site; optional peer of the CLI for `preview`).
- Tests and CI: `tests/ui/upload-docs-landing.test.ts`, `tests/ui/hero-carousel.sh`, `scripts/verify-artifact-browser.ts`, and `.github/workflows/artifacts.yml` gain CLI package verification on Node and Bun.
- All new and edited runtime code follows the project's Effect conventions; React components, Blume configuration and MDX content are the exceptions.
