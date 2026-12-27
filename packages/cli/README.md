# specemit

Generate SDKs, documentation, Scalar references, Postman collections and MCP
servers from an OpenAPI specification, on your machine or in CI. Output goes
to one folder you own, with a `specemit.manifest.json` that records what
Specemit wrote.

This release has the foundation commands (`init`, `inspect`, `convert`), the
output targets (`generate`, `sdk`, `docs`, `scalar`, `postman` and
`postman sync`, `mcp` and `mcp serve`, `schema`) and `preview`, one local
site for everything you generated.

## Install

Specemit runs on Node.js 22.19 or newer and on Bun 1.3.10 or newer.

```bash
npm install --save-dev specemit
```

Or run it without installing:

```bash
npx specemit --help
```

```bash
bunx specemit --version
```

## Specifications Specemit reads

Every command that reads a specification takes a file path, an `http(s)` URL,
or `-` for stdin, in JSON or YAML: Swagger 2.0, OpenAPI 3.0 and 3.1, and
Postman v2.x collections. Specemit validates the document once and upgrades it
to OpenAPI 3.1. External `$ref`s (for example `./schemas.yaml#/Pet`) are
resolved first unless you pass `--no-bundle`. Files and responses larger than
50 MiB are rejected.

## Start a project: `specemit init`

`init` writes `specemit.config.ts` from your answers and generates nothing.
In a terminal it asks for the specification, the targets and the output
folder:

```bash
npx specemit init
```

In scripts, give the answers as flags (repeat `-t` for each target):

```bash
npx specemit init ./openapi.yaml -t sdk -t docs -o ./generated
```

The result:

```ts
import { defineConfig } from 'specemit'

export default defineConfig({
  input: './openapi.yaml',
  out: './generated',
  targets: ['sdk', 'docs'],
})
```

An existing config file is replaced only after you confirm, or with
`--force`. Use `--config ./path/specemit.config.json` to write JSON instead.
The config loads even where `specemit` is not installed (for example when you
run it with `npx`): the CLI resolves the `specemit` import to itself.

## Check a specification: `specemit inspect`

`inspect` validates a specification and reports its title, version, source
format, operation, schema and webhook counts, and any diagnostics. It writes
nothing. External `$ref`s are bundled first; the source format stays what you
wrote (`openapi-yaml` for a YAML file, `openapi-json` for JSON).

```bash
npx specemit inspect ./openapi.yaml
```

```bash
cat ./openapi.yaml | npx specemit inspect -
```

```bash
npx specemit inspect https://example.com/openapi.json --header "Authorization: Bearer $API_TOKEN"
```

If a URL answers 401 or 403 in a terminal, Specemit asks for a header value
with masked input and retries once. The value stays in memory: it is never
written to the config file, the manifest, logs or `--json` output.

## Normalize a specification: `specemit convert`

`convert` writes the validated OpenAPI 3.1 document to `<out>/openapi/` as
`openapi.json`, `openapi.yaml`, or both (the default). It accepts every input
format, including Postman collections.

```bash
npx specemit convert ./openapi.yaml -o ./generated
```

```bash
npx specemit convert ./api.postman_collection.json --format both
```

```bash
npx specemit convert ./openapi.yaml --format json --provenance --dry-run
```

| Option                      | Default                                    | Effect                                                               |
| --------------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| `--format json\|yaml\|both` | `both` (or `openapi.format` in the config) | Which files to write                                                 |
| `--provenance`              | off (or `openapi.provenance`)              | Add an `x-specemit-provenance` block with the source format and hash |

## Generate several targets: `specemit generate`

`generate` loads the specification once, plans every selected target from that
one normalized document, and writes all of them in one step with one manifest.
Repeat `-t` for each target: `sdk`, `docs`, `scalar`, `postman`, `mcp`, `openapi`.

```bash
npx specemit generate ./openapi.yaml -t sdk -t docs -t postman -t openapi -o ./generated
```

With a config file that names the input and the targets, no arguments are
needed and nothing is asked:

```bash
npx specemit generate
```

In a terminal with no config, `generate` (and plain `specemit`) asks for the
specification, the targets (a multiselect), the output folder and the SDK
package name, then offers to save the answers to `specemit.config.ts`. Without
a terminal a missing answer exits 2 and names the flag or config key. Target
options other than the ones asked come from the config's per-target block
(see below) or their defaults; use the target's own command to pass them as
flags.

## Generate an SDK: `specemit sdk`

`sdk` writes a TypeScript (or JavaScript) client to `<out>/sdk/`.

```bash
npx specemit sdk ./openapi.json --client axios --tests -o ./generated
```

| Option                                      | Default                   | Effect                                                    |
| ------------------------------------------- | ------------------------- | --------------------------------------------------------- |
| `--client angular\|axios\|fetch\|node\|xhr` | `fetch` (or `sdk.client`) | HTTP client                                               |
| `--language typescript\|javascript`         | `typescript`              | Output language                                           |
| `--package-name <name>`                     | `<api-title>-sdk`         | `name` in the SDK `package.json`                          |
| `--tests`                                   | off                       | Include generated tests                                   |
| `--format prettier\|biome\|none`            | `none`                    | Run that formatter over the output (it must be installed) |

`--format` runs the `prettier` or `biome` command, so it must be on `PATH`.
Install it in your project and run Specemit through `npx` or a package script,
which put `node_modules/.bin` on `PATH`:

```bash
npm install --save-dev prettier
```

```bash
npx specemit sdk ./openapi.json --format prettier -o ./generated
```

When the command is not found, the run exits 1, names the formatter and its
install command (`npm install --save-dev prettier` or
`npm install --save-dev @biomejs/biome`), and writes nothing.

## Generate documentation: `specemit docs`

`docs` writes Markdown/MDX API documentation for
[Blume](https://www.npmjs.com/package/blume) to `<out>/docs/`: an overview
(`index.mdx`), an SDK setup page, and an API Reference with one page per tag
and per operation (parameters, request body, responses with examples,
authentication and the SDK call), plus `meta.ts` navigation files and a
`blume.config.ts` with Docs and API Reference tabs. The pages use Blume's
built-in components only and import nothing, and the JSON and YAML forms of
one specification give identical files.

```bash
npx specemit docs ./openapi.yaml -o ./generated
```

```bash
npx specemit docs ./openapi.yaml --title "Acme API" --base-path /docs -o ./generated
```

```bash
npx specemit docs ./openapi.yaml --no-blume-config -o ./generated
```

| Option                | Default                                | Effect                                                         |
| --------------------- | -------------------------------------- | -------------------------------------------------------------- |
| `--title <text>`      | the API title (or `docs.title`)        | Site and overview title                                        |
| `--base-path <route>` | the site root (or `docs.basePath`)     | Mount every page under a route such as `/docs` (`basePath`)    |
| `--no-blume-config`   | config written (or `docs.blumeConfig`) | Write the pages and `meta.ts` only, to drop into your own site |

Do not run Blume inside the generated folder: Blume writes `.blume/` and
`dist/` next to its config, and Specemit stops on files it did not create the
next time it writes `docs/`. Preview it with `npx specemit preview`, which
composes the site in `.specemit/preview/` and leaves `docs/` untouched. To
build the site yourself, copy the folder into a Blume project's content folder,
or copy it elsewhere and run `npx blume build` in the copy. The first line of
the generated `blume.config.ts` says the same:

```ts
// Generated by Specemit; regenerating replaces this folder. Preview it with `npx specemit preview`, or copy the folder elsewhere and run `npx blume build` in the copy.
```

## Generate a Scalar reference: `specemit scalar`

`scalar` writes an offline Scalar API reference to `<out>/scalar/`: static
viewer files, the pinned Scalar bundle, the normalized `openapi.json` and a
small Bun `server.ts`.

```bash
npx specemit scalar ./openapi.json -o ./generated
```

```bash
npx specemit scalar ./openapi.json --no-server -o ./generated
```

`--no-server` leaves out `server.ts` (default: included, or `scalar.server`
in the config). The other files, including `package.json`, are unchanged.

## Generate a Postman collection: `specemit postman`

`postman` writes a Postman v2.1 collection to `<out>/postman/`.

```bash
npx specemit postman ./openapi.json --folders paths -o ./generated
```

| Option                          | Default    | Effect                                            |
| ------------------------------- | ---------- | ------------------------------------------------- |
| `--folders tags\|paths`         | `tags`     | Group requests into folders by tag or path        |
| `--request-names fallback\|url` | `fallback` | Name requests after a fallback or the URL         |
| `--examples example\|schema`    | `example`  | Take example values from examples or from schemas |
| `--include-auth`                | off        | Include authentication info in examples           |

### Update a collection: `specemit postman sync`

`postman sync` updates an existing collection in place from the specification,
keeping its scripts and custom content, and lists the added (`+`), changed
(`~`) and removed (`-`) requests. It writes no manifest.

```bash
npx specemit postman sync ./openapi.json --collection ./api.postman_collection.json --report ./changes.json
```

| Option                | Default                        | Effect                                                      |
| --------------------- | ------------------------------ | ----------------------------------------------------------- |
| `--collection <file>` | `postman.collection` in config | The collection to update (asked for in a terminal)          |
| `--sync-examples`     | off                            | Refresh example responses from the specification            |
| `--delete-orphans`    | off                            | Delete requests the specification no longer has             |
| `--report <file>`     | none                           | Write the added, changed and removed requests there as JSON |

A `--collection` file that does not exist exits 3 before the specification is
read, naming the file: `Cannot read ./api.postman_collection.json: file not
found. Check the path given for --collection.` With `--dry-run` the changes
are listed and nothing is written. The generator
marks every request it rewrites as changed on the first sync of a collection
it did not produce; look for `+` and `-` lines for real additions and removals.

## Generate an MCP server: `specemit mcp`

`mcp` writes a standalone MCP server project to `<out>/mcp/`, one tool per
selected operation.

```bash
npx specemit mcp ./openapi.json --read-only --tag pet -o ./generated
```

| Option                                          | Default                    | Effect                                             |
| ----------------------------------------------- | -------------------------- | -------------------------------------------------- |
| `--transport stdio\|streamable-http\|both`      | `stdio`                    | Transport the project starts with                  |
| `--name <name>`                                 | `generated-api-mcp`        | Project name (lower-case letters, digits, hyphens) |
| `--tag <tag>` / `--exclude-tag <tag>`           | all; repeatable            | Only / never operations with the tag               |
| `--operation <id>` / `--exclude-operation <id>` | all; repeatable            | Only / never the operation id                      |
| `--method <METHOD>`                             | all; repeatable            | Only operations using the HTTP method              |
| `--read-only`                                   | off                        | Only GET, HEAD and OPTIONS operations              |
| `--include-deprecated`                          | off                        | Include deprecated operations                      |
| `--base-url <url>`                              | the specification's server | Base URL of the API the tools call                 |
| `--dockerfile`                                  | off                        | Add a Dockerfile                                   |
| `--allow-large`                                 | off                        | Accept a selection of more than 100 tools          |

### Serve tools without a project: `specemit mcp serve`

`mcp serve` serves the same tools over HTTP on `127.0.0.1` without writing a
project. It answers `POST /mcp` and `GET /health`, runs until you press
Ctrl+C, and frees the port when it stops. The selection options and
`--base-url` work as in `specemit mcp`. API credentials come from the
environment variables the tools declare (for example `SPECEMIT_API_BASE_URL`);
they are never printed.

```bash
npx specemit mcp serve ./openapi.json --port 8787 --read-only
```

`--port` defaults to `8787`; `0` picks a free port. If the port is already in
use, `mcp serve` exits 1 and says so, with the flag that changes it:

```text
error: Cannot serve on 127.0.0.1:8787: the port is already in use. Stop what is using it, or pass another port with --port <number> (0 picks a free one).
```

## Convert a JSON Schema: `specemit schema`

`schema` converts a JSON Schema file to a Zod module, TypeScript declarations,
or both (the default), to stdout or to a file. Here `-o` names the output
file, not a folder, and no manifest is written.

```bash
npx specemit schema ./user.schema.json --to zod
```

```bash
npx specemit schema ./user.schema.json --to typescript -o ./user.ts
```

With `-o` and `--dry-run`, `schema` prints `Would write ./user.ts` and writes
nothing. A schema file that does not exist exits 3 and names it.

## Preview everything: `specemit preview`

`preview` serves one view-only site for an output folder: **Docs** and **API
Reference** from `docs/`, then **SDK** (install, usage and every generated
file), **Scalar** (the generated reference, full height), **MCP** (tools,
transport, environment variables, client configuration and downloads) and
**Postman** or **OpenAPI** (folders, requests, import steps and downloads) for
the targets the manifest lists. A target you did not generate has no view.
There is no editing, sharing, publishing, upload, chat or analytics, and the
output folder is only read: the site is composed in `.specemit/preview/`
(`init` adds `.specemit/` to an existing `.gitignore`).

```bash
npx specemit generate ./openapi.yaml -t docs -t sdk -t scalar -t mcp -t postman
```

```bash
npx specemit preview
```

```bash
npx specemit preview ./generated --port 5000 --open
```

```bash
npx specemit preview --build ./site
```

The folder comes from the argument, then `--out`, `out` in the config, then
`./specemit`. With no `specemit.manifest.json` there, `preview` exits 2 and
says how to generate one.

The site is built by Blume (Node.js 22.19 or newer, also when you run
Specemit with Bun), an optional peer dependency that Specemit never installs
on its own. When it is missing, `preview` prints the install command for your
package manager and exits 2 without changing anything; `--install` runs that
command first and then starts the preview in the same run, with Node or Bun.
Specemit looks for Blume in `node_modules/blume` of the working directory and
its parents:

```bash
npm install --save-dev blume@^2.2.0
```

```bash
npx specemit preview --install
```

| Option          | Default       | Effect                                                              |
| --------------- | ------------- | ------------------------------------------------------------------- |
| `[dir]`         | see above     | Output folder holding `specemit.manifest.json`                      |
| `--port <n>`    | `4400`        | Port for the preview server                                         |
| `--open`        | off           | Open the preview in a browser                                       |
| `--install`     | off           | Install Blume as a dev dependency first when it is missing          |
| `--build <dir>` | serve instead | Write the site as static files (`index.html` and assets) to `<dir>` |

The server listens on the loopback interface only, on `127.0.0.1` and `[::1]`,
so both `http://localhost:<port>` and `http://127.0.0.1:<port>` answer. The SDK
and MCP views show paths relative to your project (for example
`npm install ./specemit/sdk`), never an absolute path of your machine.

`--build` refuses a folder that already has files unless `--force` is passed.
Press Ctrl+C to stop the preview; the server and its process stop and the
port is freed.

## Shared options

Every command accepts these, before or after the command name.

| Option                         | Default                                                         | Effect                                                                                                                    |
| ------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `--config <path>`              | `specemit.config.{ts,mts,js,mjs,json}` in the working directory | Configuration file to read                                                                                                |
| `-o, --out <dir>`              | `./specemit` (or `out` in the config)                           | Output folder                                                                                                             |
| `-H, --header "Name: value"`   | none                                                            | Header sent with a specification URL; repeatable; never saved                                                             |
| `--timeout <seconds>`          | `30` (or `timeout` in the config)                               | Time limit for fetching a URL                                                                                             |
| `--no-bundle`                  | bundling on                                                     | Do not resolve external `$ref`s; a specification that has them fails                                                      |
| `--verify`                     | off                                                             | Type-check generated SDK, Scalar and MCP output with TypeScript; see below                                                |
| `--force`                      | off                                                             | Write even when a target folder holds files Specemit did not create; those files are left as they are and are not adopted |
| `--dry-run`                    | off                                                             | Print the files that would be created, changed and deleted; write nothing                                                 |
| `-y, --yes`                    | off                                                             | Never prompt; a missing answer fails and names its flag                                                                   |
| `--json`                       | off                                                             | Print one JSON document to stdout and progress to stderr; never prompt                                                    |
| `--log-level <level>`          | off                                                             | Print the generator's diagnostic logs to stderr                                                                           |
| `-h, --help` / `-v, --version` |                                                                 | Help for any command / the version                                                                                        |

`--verify` runs the real TypeScript compiler over the SDK, Scalar and MCP
output before anything is written. It needs `typescript`, `bun-types` and
`@types/node` resolvable from the Specemit install (for `mcp` also
`@modelcontextprotocol/server`, `@modelcontextprotocol/hono`,
`@hono/node-server`, `hono` and `zod`); if TypeScript cannot be found the run
exits 1 with the install command. The SDK is checked with `zod` linked in, so
clients that need their own package (such as `axios`) fail verification unless
that package resolves too.

Answers come from a flag first, then the config file, then a prompt. Specemit
prompts only when stdin and stdout are terminals, `CI` is not set, and
neither `--yes` nor `--json` was passed.

## Configuration file

```ts
import { defineConfig } from 'specemit'

export default defineConfig({
  input: './openapi.yaml',
  out: './generated',
  targets: ['sdk', 'docs'],
  bundle: true,
  timeout: 30,
  openapi: { format: 'both', provenance: false },
  sdk: { client: 'fetch', packageName: 'my-sdk', tests: false },
  scalar: { server: true },
  postman: { folders: 'tags', collection: './api.postman_collection.json' },
  mcp: { transport: 'stdio', readOnly: false, tags: ['pets'] },
  docs: { title: 'Acme API', basePath: '/docs', blumeConfig: true },
})
```

Each target block takes the same names as its command's options (`sdk`:
`client`, `language`, `packageName`, `tests`, `format`; `scalar`:
`server`; `postman`: `folders`, `requestNames`, `examples`, `includeAuth`,
`collection`, `syncExamples`, `deleteOrphans`; `mcp`: `transport`, `name`,
`tags`, `excludeTags`, `operations`, `excludeOperations`, `methods`,
`readOnly`, `includeDeprecated`, `baseUrl`, `dockerfile`, `allowLarge`;
`docs`: `title`, `basePath`, `blumeConfig`).

Unknown keys and invalid values are rejected with the key named and exit code 2. Flags override the file.

## Output folder and manifest

Each target writes to its own subfolder of the output folder (`sdk/`,
`docs/`, `scalar/`, `postman/`, `mcp/`, and `openapi/` for `convert`). `specemit.manifest.json` at the folder root records the CLI
version, the source (a file inside your project as a path relative to the
output folder, a file elsewhere by its name only, a URL without its query
string) and its SHA-256 hashes, the API title and version, and,
per target, its options and every file with its hash. It has no timestamps,
absolute paths or secrets, so re-running with the same input gives identical
bytes and version control shows no change.

On a re-run Specemit replaces only the files the manifest lists for the
targets being written and deletes the ones that are no longer produced. It
compares each of those files on disk with the generated bytes, so a generated
file you edited or deleted is reported as changed (`~`, also by `--dry-run`)
and restored; when nothing differs, nothing is written and the folder keeps
identical bytes.

If a target folder contains a file the manifest does not list, Specemit stops
before writing anything (exit 2); move the file or pass `--force`. `--force`
writes around such files: it leaves them as they are and does not add them to
the manifest, so they stay unowned and the next run without `--force` stops
again.

## Exit codes

| Code  | Meaning                                                                                                                                                     |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`   | Success, or help/version printed                                                                                                                            |
| `1`   | Generation or writing failed after the input was accepted                                                                                                   |
| `2`   | Usage or configuration error: unknown command or option, invalid value, missing answer without a terminal, invalid config, unowned files in a target folder |
| `3`   | An input is unreachable (missing specification, `--collection` or schema file, HTTP error, timeout) or the specification is invalid                         |
| `130` | A prompt was cancelled or the run was interrupted                                                                                                           |

Errors go to stderr with the failing phase and any specification diagnostics.
With `--json`, the same failure is the single JSON document on stdout:

```json
{
  "ok": false,
  "error": {
    "tag": "Cli.SpecUnreachable",
    "phase": "input",
    "message": "…",
    "exitCode": 3,
    "diagnostics": []
  }
}
```
