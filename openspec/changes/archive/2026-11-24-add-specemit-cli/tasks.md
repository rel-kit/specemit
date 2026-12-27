# Tasks

Each numbered group is one phase, implemented in its own session and reviewed before the next begins. Every session invokes the `use-effect` skill before editing code and follows design decision 13.

## 1. Generator portability

- [x] 1.1 Add `@effect/platform-node@4.0.1` to the generator workspaces that need it and verify `bun install` and `bun run typecheck` succeed
- [x] 1.2 Add `makeGeneratorLive(platform)` in `packages/sdk-generator-core/src/generator/effect-core/GeneratorRuntime.ts`, keep `GeneratorLive` as the Bun default, and verify a new spec generates the petstore v3 SDK through Node layers
- [x] 1.3 Add an optional platform parameter to `makeVerificationLive`, `McpLive` and the Scalar composition, keep the default exports, and verify a new spec runs MCP and Scalar generation through Node layers
- [x] 1.4 Add the `AssetLocator` service to `packages/sdk-generator-shared` with a default layer and `fromRoot`, and verify unit specs cover a found asset and a missing asset failing with `ArtifactWorkflowError`
- [x] 1.5 Route the SDK template, MCP template and Scalar asset lookups through `AssetLocator`, and verify a spec proves byte-identical SDK, MCP and Scalar output from a copied asset root
- [x] 1.6 Audit every remaining `import.meta.url`, `createRequire` and `require.resolve` use in `packages/sdk-generator*` non-test source, record each site and its handling in `design.md`, and verify none depends on its source file location without going through `AssetLocator`, a declared dependency, or a documented build-time define
- [x] 1.7 Extract the JSON Schema to Zod/TypeScript conversion from `apps/docs/server/api/routes.ts` into `packages/sdk-generator-shared`, have the route call it, and verify a package spec and the existing route test pass
- [x] 1.8 Add a Node-versus-Bun parity spec over the approved positive fixtures for SDK, docs, Scalar, Postman and MCP, and verify paths and bytes match
- [x] 1.9 Run the existing parity, artifact-workflow, public-compatibility and `apps/docs/server/api` suites and verify they pass with no changes to their expectations

## 2. CLI foundation

- [x] 2.1 Scaffold `packages/cli` (`name: specemit`, `bin`, `src/index.ts`, `src/bin.ts`, `tsconfig.json`), register it in root `tsconfig.json`, `knip.json`, `tests/migration/dependency-direction.test.ts`, `tests/migration/specemit-identity.test.ts` and `tests/migration/workspace-contract.test.ts`, and verify `bun run konsistent` and `bun test tests/migration` pass
- [x] 2.2 Add the `tsup` build that inlines `@specemit/*`, keeps third-party packages external and copies templates to `dist/assets`, and verify `node packages/cli/dist/bin.js --version` and `bun packages/cli/dist/bin.js --version` print the version
- [x] 2.3 Add the `Platform` layer with Node and Bun variants selected in `bin.ts`, and verify a spec runs the same command through both
- [x] 2.4 Add the error types and the single exit-code mapping (0, 1, 2, 3, 130), and verify a spec asserts each code and that header values never appear in output
- [x] 2.5 Add the `Prompter` service over `@clack/prompts` with `layer`, `disabled` and `scripted`, and verify specs cover an answered prompt, a cancelled prompt and a disabled prompt naming the flag to pass
- [x] 2.6 Add the `Reporter` service with interactive, plain and JSON layers, and verify a spec asserts `--json` writes exactly one JSON document to stdout and logs to stderr
- [x] 2.7 Add the `ConfigFile` service and `defineConfig` (schema-validated, `--config` override, flag-over-config precedence), and verify specs cover a valid config, an unknown key and a flag override
- [x] 2.8 Add the `SpecSource` service for file, URL (headers, timeout, size cap) and stdin with `$ref` bundling and canonicalization, and verify specs cover JSON, YAML, Swagger 2.0, a Postman collection, an external `$ref`, `--no-bundle`, a 404 URL and every `upload-docs-demo-invalid` fixture exiting 3
- [x] 2.9 Add the manifest schema and the `OutputWriter` service (ownership check, diff, staged write, `--force`, `--dry-run`), and verify specs cover first write, repeat run with no changes, stale-file removal, an unowned file blocking the run, and a dry run leaving the folder byte-identical
- [x] 2.10 Add the root command with shared options and the `inspect`, `convert` and `init` commands using the flag → config → prompt resolution, and verify specs run each through `Command.runWith` including `--help` listing every option
- [x] 2.11 Add the interactive 401/403 header prompt with masked input, and verify a spec proves the retry succeeds and the value is absent from the manifest, config and output
- [x] 2.12 Write `packages/cli/README.md` covering install, `init`, `inspect`, `convert`, shared options and exit codes, and verify every command in it runs as written against a fixture

## 3. Output targets

- [x] 3.1 Add `SdkTarget` and the `sdk` command with client, language, package name, tests, plugin and formatter options, and verify a spec generates petstore v3 for fetch and axios and the output type-checks with `tsc --noEmit`
- [x] 3.2 Add `ScalarTarget` and the `scalar` command with `--no-server`, and verify a spec asserts the static file set and that `--no-server` omits `server.ts`
- [x] 3.3 Add `PostmanTarget` and the `postman` command with folder, naming, example and auth options, and verify a spec validates the collection against the bundled Postman schema
- [x] 3.4 Add the `postman sync` command with `--collection`, `--sync-examples`, `--delete-orphans` and `--report`, and verify a spec shows an added operation appearing in the collection and the report
- [x] 3.5 Add `McpTarget` and the `mcp` command with transport, name, selection, read-only, base URL, Dockerfile and `--allow-large` options, and verify a spec asserts tag and read-only selection and the generated project's file set
- [x] 3.6 Add the `mcp serve` command over the platform HTTP server with scoped shutdown, and verify a spec lists tools through an MCP client request and that the port is free after interruption
- [x] 3.7 Add the `schema` command with `--to` and `-o`, and verify a spec converts a JSON Schema fixture to Zod and to TypeScript
- [x] 3.8 Add the `generate` command (one load, concurrent target planning, one manifest commit, interactive target and option prompts, save-to-config offer), and verify specs cover all five targets, a config-driven run with no prompts, and a scripted interactive run
- [x] 3.9 Add `--verify` with the no-op default and a clear failure when TypeScript is not resolvable, and verify specs cover both paths
- [x] 3.10 Add a determinism spec that runs `generate` twice for every target and asserts identical trees and manifests
- [x] 3.11 Extend `packages/cli/README.md` with every target command and option, and verify each documented command runs as written against a fixture

## 4. Docs output and preview

- [x] 4.1 Read the installed Blume package docs (content authoring, built-in components, `meta.ts`, navigation, static assets, custom pages), record the component and navigation mapping and any fallback in `design.md`, and verify the mapping names a Blume construct or fallback for every documentation-model element
- [x] 4.2 Add the Blume materializer for the documentation model (overview, tag and operation pages, `meta.ts`, optional `blume.config.ts`), and verify specs assert the page set and navigation for petstore v3 and byte-identical output for the JSON and YAML upload fixtures
- [x] 4.3 Add `DocsTarget` and the `docs` command with `--title`, `--base-path` and `--no-blume-config`, and verify a spec asserts the emitted files for each option
- [x] 4.4 Verify the emitted `docs/` for petstore v3 builds with `blume build` with no errors and every operation reachable from navigation
- [x] 4.5 Move the MCP and Postman view derivations the hosted viewer uses into shared package functions, have the app call them, and verify package specs and the existing app specs pass
- [x] 4.6 Add `PreviewSite.compose` generating the SDK, Scalar, MCP and Postman/OpenAPI pages from the manifest into `.specemit/preview/`, and verify specs cover docs only, docs plus Scalar, and all five targets, with no view for an absent target and no change to the output folder
- [x] 4.7 Add the `preview` command (`--port`, `--open`, `--install`, `--build`) with config and manifest discovery, the missing-engine and missing-manifest failures, and scoped shutdown, and verify specs cover each failure message and that the port is free after interruption
- [x] 4.8 Verify in a browser that the preview for petstore v3 shows the Docs, API Reference, SDK, Scalar, MCP and Postman views with no console errors and no edit, share, publish, upload or chat control, then stop the server
- [x] 4.9 Extend `packages/cli/README.md` with `docs` and `preview`, and verify each documented command runs as written

## 5. Feature flags

- [x] 5.1 Add `apps/docs/app/feature-flags.ts` (`FeatureFlags` service from `effect/Config` plus the React snapshot) for `cloudUpload`, `cloudViewer` and `cloudWorker`, default off, and verify specs cover unset, `true` and any other value for each flag
- [x] 5.2 Gate the cloud pages (`/generated-docs`, `/[doc-id]`, `/projects/[project-id]`, `/artifacts`, `/operator/artifacts`, `/demos`) with `notFound()`, and verify route specs return 404 with flags off and render with flags on
- [x] 5.3 Gate the cloud route handlers (`/rpc`, `/api/v1/*`, `/scalar/[projectId]`, `/mcp/[projectId]`, `/sdk/generate`, `/format-schema`, `/docs/demos*`) through one shared guard, and verify handler specs return 404 with flags off and existing behaviour with flags on
- [x] 5.4 Make `apps/docs/server/artifact-worker.ts` exit 0 when `cloudWorker` is off and start it from the `dev` script only when on, and verify a spec covers the early exit and `bun run --filter @specemit/docs dev` starts only the web app by default
- [x] 5.5 Hide links to cloud routes in `/docs/[slug]` and shared navigation when their flag is off, and verify a test collects every link with flags off and finds none to a cloud route
- [x] 5.6 Add the three flags to `scripts/verify-artifact-browser.ts` and verify `bun run test:browser` passes with all flags on
- [x] 5.7 Add `.env.example` listing the three flags with defaults and effects, update `README.md` and `apps/docs/content/docs/artifact-operations.mdx`, and verify the documented variable names match the flag module

## 6. Landing page

- [x] 6.1 Add the typed command list shared by the landing page and the guide coverage check, and verify a spec asserts every listed command exists in the CLI command tree
- [x] 6.2 Change `packages/ui/src/components/hero-section-1.tsx` to take navigation items, calls-to-action and the companion slot as props, and verify the docs app type-checks and the hero renders with app-supplied items
- [x] 6.3 Build the CLI hero with a copyable terminal block and keyboard-accessible copy control that announces success, and verify with `agent-browser` that the copied text equals the displayed command
- [x] 6.4 Build the outputs section with one command card per target (SDK, docs, Scalar, Postman, MCP) and the generate → preview → own-it workflow, and verify each card's command matches the typed command list
- [x] 6.5 Rewrite the comparison, FAQ and footer for the CLI product, link the guide through `NEXT_PUBLIC_GUIDE_URL`, render the upload slot only when `cloudUpload` is on, and verify no upload, demo or remembered-docs content renders with flags off
- [x] 6.6 Add the output-preview section with placeholders sized for the phase 8 screenshots and video so layout does not shift, and verify no layout shift when media is swapped in
- [x] 6.7 Update `tests/ui/upload-docs-landing.test.ts` and `tests/ui/hero-carousel.sh` for the new page and add a flags-on case for the upload slot, and verify `bun test tests/ui` passes
- [x] 6.8 Verify the landing page with `agent-browser` at 320, 390, 768 and 1440 in light and dark: no horizontal overflow, command blocks contained, visible focus on every control, no console errors; save the evidence under the change folder and stop the dev server

## 7. Blume guide site

- [x] 7.1 Scaffold `apps/guide` (`@specemit/guide`, Blume, `blume.config.ts`, `tsconfig.json`, `dev` and `build` scripts), register it in root `tsconfig.json`, `knip.json` and the migration tests, and verify `bun run konsistent` and the guide build succeed
- [x] 7.2 Write the start pages (what Specemit produces, install, first run with `init` and `generate`), and verify every command on them runs as written on Node and on Bun
- [x] 7.3 Write the inputs guide (files, URLs, private specs with `--header`, stdin, `inspect`, `convert`, bundling), and verify each example runs against a fixture
- [x] 7.4 Write the SDK, docs-and-preview, Scalar, Postman (including `postman sync`), MCP (including `mcp serve`) and JSON Schema guides, each covering every option of its commands, and verify each example runs against a fixture
- [x] 7.5 Write the configuration-file guide and the output, manifest and versioning guide with a CI recipe, and verify the CI example runs without a terminal and exits 0
- [x] 7.6 Write the troubleshooting guide from the CLI's real error messages and exit codes, and verify each quoted message matches the CLI output
- [x] 7.7 Add the coverage check that compares the CLI command and option list with the guide content, and verify it passes and fails when a command is removed from the guide
- [x] 7.8 Verify the built guide in a browser: navigation has task guides only, search finds a command name, no broken links; stop any server started

## 8. Preview media

- [x] 8.1 Add `scripts/capture-cli-previews.ts` as an Effect program that builds the CLI, generates all targets from the petstore fixture, starts a scoped preview, captures each view in light and dark with `agent-browser`, and stops the server, and verify running it twice produces the same file set and leaves no process or port in use
- [x] 8.2 Commit the screenshots under `apps/docs/public/cli-preview/` and the guide's assets, wire them into the landing preview section and the docs, Scalar, MCP and Postman guide pages with alternative text, and verify both sites build with no missing media
- [x] 8.3 Record one short terminal-to-browser video of generate and preview with a poster frame, add it to the landing page without autoplay sound, and verify it plays in the browser and the page keeps its layout while it loads
- [x] 8.4 Add a root script entry for the capture command and document it in the guide's contributing note, and verify the documented command runs as written

## 9. Release hardening

- [x] 9.1 Add `scripts/verify-cli-package.ts` as an Effect program that packs the CLI, installs the tarball into a temporary project, runs every target under Node and under Bun on the petstore fixtures, and checks manifest hashes, and verify it passes locally
- [x] 9.2 Add the package verification and the CLI and guide test suites to `.github/workflows/artifacts.yml`, and verify the workflow file is valid and the commands it names run locally
- [x] 9.3 Run one real interactive session of `specemit` in a terminal against the petstore fixture and one against a public specification URL, and verify prompts, spinners, saved config and exit codes behave as specified
- [x] 9.4 Update the root `README.md` to lead with the CLI and link the guide, and verify every command in it runs as written
- [x] 9.5 Run `bun run check`, `bun run konsistent`, `openspec validate add-specemit-cli --strict` and a read-only knip report (`bunx knip --no-exit-code`; never the root `knip` script, which runs with `--fix --allow-remove-files` and deletes files), and verify all pass with no unrelated file changes

## 10. CLI fixes found while writing the guide

Runs after group 7 and before group 8. Each defect was reproduced with the built CLI by the guide session; `evidence/phase-7/` has the raw runs.

- [x] 10.1 Make `preview --install` succeed in one run under Bun and Node (resolve Blume freshly after installing instead of reusing a cached failed lookup), and verify a spec covers install-then-serve and a manual run under both runtimes starts the preview
- [x] 10.2 Correct the comment in the generated `docs/blume.config.ts` so it no longer tells users to run Blume inside the generated folder and points to `specemit preview` and building a copy, and verify the docs specs assert the new text and a regenerated fixture needs no `--force`
- [x] 10.3 Make `schema -o <file> --dry-run` report what it would write and write nothing, and verify a spec asserts the wording and that no file exists afterwards
- [x] 10.4 Make `mcp serve` on a busy port fail with the reason (address in use) and the flag that changes the port, and verify a spec binds the port first and asserts the message and exit code
- [x] 10.5 Make `postman sync --collection <missing>` fail with a user-facing message naming the file and exit code 3, without internal error text, and verify a spec asserts it
- [x] 10.6 Make `inspect` report the original source format for specifications with external references (YAML stays `openapi-yaml`), and verify a spec with a YAML fixture that has an external `$ref`
- [x] 10.7 Make `generate --help` describe `--target` with every accepted target including `docs`, derived from the same list the option validates against, and verify a spec compares the help text with the accepted choices
- [x] 10.8 Make a re-run restore generated files that were edited or deleted on disk: compare each owned file with the manifest hash, report it as changed (also in `--dry-run`), and rewrite it; verify specs cover an edited file, a deleted file and a dry run, and that an unchanged tree still writes nothing
- [x] 10.9 Make `--format prettier|biome` fail with a message that names the missing formatter and how to install it when it is not resolvable, and verify a spec asserts it
- [x] 10.10 Update `packages/cli/README.md` for 10.1–10.9 and state plainly that `--force` writes around files Specemit does not own without adopting them, and verify every changed README command runs as written; then run the full CLI suite, typecheck and the Node and Bun all-targets comparison

- [x] 10.11 Make the preview's SDK view show the install command with a path relative to the project (never an absolute machine path), and verify a compose spec asserts no absolute path appears in any generated preview page
- [x] 10.12 Reword the preview's MCP view subtitle so it names the server once (for example "MCP server `<name>`"), and verify the compose spec asserts the text
- [x] 10.13 Make `specemit preview` reachable at both `localhost` and `127.0.0.1` on its port, and verify a manual run answers on both addresses under Node and Bun and the port is free after interruption

## Workflow follow-up

- Publish `specemit` to npm after the packed-tarball verification passes and the change is approved.
- Archive the change with `openspec-archive-change` once the review requirements are satisfied, then verify the archived specs.
