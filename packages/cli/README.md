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

`init` writes `specemit.config.ts` from your answers and generates nothing,
except when you accept the [setup for a monorepo](#set-up-a-monorepo). In a terminal it asks for the specification, the targets and the output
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

### Set up a monorepo

Run `init` in a terminal at the root of a pnpm, npm, Yarn or Bun workspace that
has at least one package, and it offers to set up the SDK as a package your
apps import by name. Turbo, Nx and Lerna work through that workspace. Nx
tsconfig paths, Rush and Deno workspaces are not supported.

```bash
npx specemit init
```

It reads the specification, suggests the folder and name of each package (for
example `./packages/petstore` and `@acme/petstore`), lists the packages that can
use the SDK, and asks whether to install. Nothing is written until you have
answered everything. Then `init`:

- generates the targets in the [monorepo layout](#packages-in-a-monorepo);
- saves the answers, in your Prettier format if the repository uses Prettier;
- adds the package folders to the workspace if it does not include them;
- adds the SDK to the `dependencies` of the packages you picked;
- runs the install with your package manager, if you said yes. If that fails,
  the files stay and the exit code is 1.

`mcp` uses the SDK package, so selecting it also selects `sdk`. `--dry-run`
lists the files and changes nothing. Running `init` again updates the same
packages without asking for their names.

The SDK is TypeScript source without a build. An app that uses it needs a
bundler, or a runtime that loads TypeScript such as Bun or `jiti`, and
`"moduleResolution": "bundler"` in its `tsconfig.json`.

Without a terminal, in CI, and with `--yes` or `--json`, no setup is offered.
Set [`layout`](#packages-in-a-monorepo) in the configuration instead.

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

Output written to a folder has no size limit of its own: only the input is
limited to 50 MiB. A 32 MiB specification converts to JSON and YAML files of
that size.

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

| Option                                      | Default                      | Effect                                                     |
| ------------------------------------------- | ---------------------------- | ---------------------------------------------------------- |
| `--client angular\|axios\|fetch\|node\|xhr` | `fetch` (or `sdk.client`)    | HTTP client                                                |
| `--language typescript\|javascript`         | `typescript`                 | Output language                                            |
| `--package-name <name>`                     | `<api-title>-sdk`            | `name` in the SDK `package.json`                           |
| `--tests`                                   | off                          | Include generated tests                                    |
| `--format prettier\|biome\|none`            | `prettier` (or `sdk.format`) | Formatter for the SDK files; see [Formatting](#formatting) |
| `--group-by path\|tag`                      | `path` (or `sdk.groupBy`)    | How methods are grouped into resources                     |

`--group-by` decides where a method lives on the client. `path`, the default,
uses the first path segment and the tag. `tag` puts a method under its first
tag alone, which suits APIs whose paths are one dotted segment each, such as
Slack's `/chat.postMessage`:

```ts
// --group-by path (default)
await sdk.chatPostMessage.chat.chatPostMessage({ channel, text })
// --group-by tag
await sdk.chat.chatPostMessage({ channel, text })
```

Method names do not change. An operation without a tag keeps its path-based
place, and the run reports how many operations were grouped each way
(`SDK_GROUPED_BY_TAG`). `docs` and `mcp` take the same option, and all three
read `sdk.groupBy` from the configuration file, so set it there when you
generate more than the SDK.

The SDK is formatted with the built-in Prettier by default; see
[Formatting](#formatting). `--format biome` runs your own `biome` command
instead, so it must be on `PATH`: install it in your project
(`npm install --save-dev @biomejs/biome`) and run Specemit through `npx` or a
package script. When the command is not found, the run exits 1, names the
install command and writes nothing. `--format none` writes the SDK as emitted.

### Response validation in the generated SDK

Generated methods check each success response against the schema from the
specification. The client option `validateResponses` chooses what a mismatch
does: `'warn'` (the default) returns the body as received and reports the
mismatch once through the client's `logger.warn`, which is `console.warn`
unless you pass a `logger`; `'throw'` rejects with `ResponseValidationError`;
and `'off'` returns the body without checking it. Real APIs stray from their
specifications, so the default does not fail a call the server answered. Set
`'throw'` on the client, or for one call, to make a mismatch an error:

```ts
import { ResponseValidationError, SdkClient } from './generated/sdk'

const sdk = new SdkClient({ baseUrl, validateResponses: 'throw' })
await sdk.pet.findPetsByStatus(
  { status: 'available' },
  { validateResponses: 'off' },
)
```

With `'warn'` and `'off'` the returned value may not match its TypeScript type.
A generated MCP server sets `'throw'` on its own SDK client, so a tool still
reports a mismatching body as `API_RESPONSE_INVALID`.

`ResponseValidationError` is an `Error` with `operation`, `issues` (the Zod
issues), `response` (the body as received) and `cause` (the original
`ZodError`). The generated `README.md` in the SDK folder documents the option
with calls from your own API.

### Requests and responses in the generated SDK

- **Headers.** Each method sends an `Accept` header built from the media types
  its operation declares for success responses, JSON first, or `*/*` when it
  declares none; an `Accept` in the client headers replaces it, and one passed
  for a call wins over both. `Content-Type` comes from the declared request
  body and only a `Content-Type` passed for that call replaces it; one in the
  client headers applies only to a request without a body.
- **Forms and query parameters.** Form-urlencoded bodies follow the media
  type's `encoding` object and query parameters their `style` and `explode`:
  `deepObject` gives `address[city]=Riyadh` and `expand[0]=sources`, `form`
  with `explode` repeats an array's key, and `form` without it joins values
  with commas. A nested object with no declared encoding is sent in bracket
  notation.
- **File uploads.** A `format: binary` field of a `multipart/form-data` body
  accepts a `Blob` or `File` (sent as a file part), the base64 wrapper
  `{ base64, filename, contentType }`, or a plain string. Arrays of files take
  the same values.
- **Response bodies.** JSON is parsed; `text/*`, XML, NDJSON and form-encoded
  bodies are returned as text; other types as a `Blob`. A body without a
  `Content-Type` is parsed as JSON when possible, else returned as text. An
  empty body resolves to `undefined`. A success response whose JSON cannot be
  parsed throws `ResponseParseError`, an `ApiError` with the status, the URL and
  the raw text.
- **Redirects.** The client option and per-call option `redirect` is `'follow'`
  by default; `fetch` drops `Authorization` and `Cookie` when a redirect leaves
  the origin, but forwards other headers such as a custom API key. With `'manual'`, a 3xx status the operation declares resolves
  with a `RedirectResult` (`status`, `location`, `url`) and any other 3xx
  throws `ApiError`. The `xhr` and `angular` clients always follow redirects,
  and so does `axios` in a browser.

```ts
import { RedirectResult, SdkClient } from './generated/sdk'

const sdk = new SdkClient({ baseUrl })
await sdk.disputes.uploadAttachment({
  body: {
    attachment: new File([bytes], 'receipt.pdf', { type: 'application/pdf' }),
  },
})
const result = await sdk.repos.downloadTarball(
  { owner, repo, ref: 'main' },
  { redirect: 'manual' },
)
if (result instanceof RedirectResult) console.log(result.location)
```

## Generate documentation: `specemit docs`

`docs` writes the API documentation as Markdown (`.mdx`) to
`<out>/docs/reference/`: an overview (`index.mdx`) with the architecture
diagram, resources and file tree, an SDK page (`sdk-configuration.mdx`), and
one page per operation under `(api)/<tag>/` with the SDK call, authentication,
parameters, request body and responses with examples. A `meta.json` per folder
sets the sidebar order, following Fumadocs' conventions. Every page also
compiles as MDX: text of your specification that looks like code, such as
`{id}` or `<token>`, is escaped. The JSON and YAML
forms of one specification give identical files.

```bash
npx specemit docs ./openapi.yaml -o ./generated
```

```bash
npx specemit docs ./openapi.yaml --title "Acme API" -o ./generated
```

| Option                 | Default                         | Effect                                                               |
| ---------------------- | ------------------------------- | -------------------------------------------------------------------- |
| `--title <text>`       | the API title (or `docs.title`) | Title of the overview                                                |
| `--group-by path\|tag` | `path` (or `sdk.groupBy`)       | Call paths in the examples; use the value the SDK was generated with |

Read the pages with `npx specemit preview`.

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

`postman` writes a Postman v2.1 collection to `<out>/postman/`. If the
converter cannot build the collection, the error gives its reason and, when
one path alone causes the failure, the JSON Pointer of that path
(`POSTMAN_CONVERSION_FAILED`).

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

| Option                                          | Default                    | Effect                                                              |
| ----------------------------------------------- | -------------------------- | ------------------------------------------------------------------- |
| `--transport stdio\|streamable-http\|both`      | `stdio`                    | Transport the project starts with                                   |
| `--name <name>`                                 | API title slug + `-mcp`    | Project name (lower-case letters, digits, hyphens)                  |
| `--tag <tag>` / `--exclude-tag <tag>`           | all; repeatable            | Only / never operations with the tag                                |
| `--operation <id>` / `--exclude-operation <id>` | all; repeatable            | Only / never the operation id                                       |
| `--method <METHOD>`                             | all; repeatable            | Only operations using the HTTP method                               |
| `--read-only`                                   | off                        | Only GET, HEAD and OPTIONS operations                               |
| `--include-deprecated`                          | off                        | Include deprecated operations                                       |
| `--base-url <url>`                              | the specification's server | Base URL of the API the tools call                                  |
| `--dockerfile`                                  | off                        | Add a Dockerfile                                                    |
| `--allow-large`                                 | off                        | Accept a selection of more than 100 tools (at most 500)             |
| `--strict`                                      | off                        | Fail when an operation cannot become a tool, instead of skipping it |
| `--group-by path\|tag`                          | `path` (or `sdk.groupBy`)  | Layout of the SDK embedded under `src/sdk/`; tool names stay        |

A selection has two size limits. More than 100 operations need `--allow-large`,
because a server with that many tools is hard for an assistant to use. More
than 500 are refused whatever flags are passed: `--allow-large` does not lift
this limit. The error states how many operations were selected:

```text
error: The mcp target failed during selection: 606 operations are selected, but one MCP server holds at most 500 tools. Narrow the selection with --tag, --operation, --method, --read-only or --exclude-tag. --allow-large only lifts the 100-tool acknowledgement; 500 is a fixed limit.
```

For a specification that large, generate one server per area of the API, for
example `specemit mcp ./stripe.json --read-only --allow-large` or
`specemit mcp ./github.json --tag issues --tag pulls --allow-large`.

### Operations that cannot become tools

Some operations have no faithful tool mapping: a binary response, a request
body in a media type other than JSON, form, multipart, text or octet-stream,
or a required parameter whose serialization is ambiguous. Such an operation is
skipped and the server is generated from the rest. Each skipped operation is a
`warning` diagnostic in `--json` output, with the operation id and pointer,
`summary.skipped` holds the count, and the first five are listed on stderr:

```text
warning: mcp: skipped 4 of 297 operations that cannot become tools:
  - GET /files/{file_id}/content: MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED
  …
  --json lists each one with its reason; --strict fails instead of skipping.
```

The run fails only when no operation is left, when you named the operation
with `--operation`, or with `--strict`. Three defects are mapped instead of
skipped, each with a diagnostic:

- Parameters whose names differ only in punctuation get distinct input names
  (`StartTime`, `StartTime<` and `StartTime>` become `startTime`,
  `startTimeLt` and `startTimeGt`; a name repeated in another location gets
  the location, as in `idQuery`). The name sent to the API is unchanged.
- A path variable with no declared parameter (`/orders/{order_id}/track`)
  becomes a required string input.
- An optional parameter that cannot be serialized is left out of its tool.
  With `--strict` the operation fails instead.

A form-urlencoded body with nested objects, arrays or arrays of objects is a
tool like any other: the tool's `body` input describes the nested members, and
the server sends them the way the SDK does (bracket notation such as
`address[city]=Riyadh`, or the field's declared `style` and `explode`). Still
skipped (`MCP_BODY_SHAPE_UNSUPPORTED`, with the reason): a form body that is
not one plain object, a file inside a form-urlencoded or JSON body, and a
multipart file nested inside an object.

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

`preview` serves one view-only site for an output folder: **Docs** (the pages
of `docs/`, with sidebar, search and diagrams) and **API Reference** (every
operation in one table), then **Scalar** (the generated reference), **MCP**
(setup steps, client configuration, environment variables, tools and files) and
**Postman** (collection download, import steps and requests) or **OpenAPI**
(downloads) for the targets the manifest lists. A target you did not generate
has no view. There is no editing, sharing, publishing, upload, chat or
analytics, and your output folder is only read. The site ships with Specemit,
so a preview installs nothing.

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

| Option          | Default       | Effect                                                              |
| --------------- | ------------- | ------------------------------------------------------------------- |
| `[dir]`         | see above     | Output folder holding `specemit.manifest.json`                      |
| `--port <n>`    | `4400`        | Port for the preview server; `0` picks a free one                   |
| `--open`        | off           | Open the preview in a browser                                       |
| `--build <dir>` | serve instead | Write the site as static files (`index.html` and assets) to `<dir>` |

The server listens on the loopback interface only, on `127.0.0.1` and `[::1]`,
so both `http://localhost:<port>` and `http://127.0.0.1:<port>` answer. The MCP
view shows paths relative to your project (for example `./specemit/mcp`), never
an absolute path of your machine. In the
[monorepo layout](#packages-in-a-monorepo) the site also shows the MCP package
at `mcp.out`, with the commands for your package manager.

Reload the page to see edited or regenerated output; a page you edited shows
when it was changed. `--build` writes to a new or empty folder. With `--force`
it also replaces an earlier build, whose files are listed in
`preview-files.json`. A folder that holds anything else, such as a `CNAME` you
added, is always refused, and so are a file, your project and the output
folder. The built site needs a file server; it does not open from `file://`.
Files in the output folder that link to somewhere outside it are refused. A
port in use exits 1 and is named. Press Ctrl+C to stop the preview and free the port.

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
| `--no-format`                  | formatting on (or `format: false` in the config)                | Write generated files as emitted, without formatting them; wins over `--format`; see [Formatting](#formatting)            |
| `--force`                      | off                                                             | Write even when a target folder holds files Specemit did not create; those files are left as they are and are not adopted |
| `--dry-run`                    | off                                                             | Print the files that would be created, changed and deleted; write nothing                                                 |
| `-y, --yes`                    | off                                                             | Never prompt; a missing answer fails and names its flag                                                                   |
| `--json`                       | off                                                             | Print one JSON document to stdout and progress to stderr; never prompt                                                    |
| `--log-level <level>`          | off                                                             | Print the generator's diagnostic logs to stderr                                                                           |
| `-h, --help` / `-v, --version` |                                                                 | Help for any command / the version                                                                                        |

### Formatting

Every generated code, JSON, Markdown, MDX, YAML and HTML file is formatted
with Prettier before it is written, for every target: the SDK and its README
and tests, the docs pages, the Scalar and MCP projects, the Postman collection
and the converted OpenAPI files. Prettier ships with Specemit, so nothing has
to be installed, and the style is fixed: 100 columns, two spaces, single
quotes, semicolons, trailing commas, and quotes around object keys only where
needed. Your own `.prettierrc` is not read, so the output is the same on every
machine. Run your formatter over the output folder afterwards if you want
another style.

`--verify` checks the formatted files, the ones that are written.

- A file longer than 2,000,000 characters is written as emitted, because
  formatting one such file takes around a gigabyte of memory. One `FORMAT_SKIPPED_LARGE` diagnostic gives
  the count and the first paths. Two files are always written byte for byte: the
  vendored `scalar/scalar.js` bundle, and the normalized `openapi.json` of
  `convert` and `scalar`, whose SHA-256 is the `canonicalSha256` the manifest
  records. `postman sync` reports the same two diagnostics for the collection
  it updates.
- A file Prettier cannot parse is written as emitted and reported with a
  `FORMAT_FAILED` warning that names the file and the parser error. The run
  still succeeds.

To turn formatting off, pass `--no-format` or set `format: false` at the top
of the configuration file. For the SDK alone, `--format none` (or
`sdk.format: 'none'`) does the same, and `--format biome` runs your `biome`
command instead of the built-in Prettier.

When these settings disagree, the SDK formatter is decided in this order:

1. `--no-format` turns formatting off, even beside `--format biome`.
2. Otherwise a `--format` flag decides, even when the configuration file has
   `format: false`. It applies to the SDK files; the other targets and the
   manifest still follow `format: false`.
3. Otherwise `format: false` turns formatting off, even when the file also
   sets `sdk.format`.
4. Otherwise `sdk.format` decides, and the default is `prettier`.

The manifest's `format` option for the SDK records what ran: `none` when
nothing did.

Large outputs are formatted on up to four worker threads, one batch at a time
however many targets a run generates. On Node each worker's heap is capped at
512 MB. Bun accepts that cap and ignores it (checked on Bun 1.5.0), so under
Bun memory is bounded by the four workers and the size limit above, not by a
heap cap.

Upgrading from a release that did not format: the first run rewrites nearly
every generated file once. The content is the same; review that diff
separately, or generate with `--no-format` to keep the old layout.

`--verify` runs the real TypeScript compiler over the SDK, Scalar and MCP
output before anything is written. It needs `typescript`, `bun-types` and
`@types/node` resolvable from the Specemit install (for `mcp` also
`@modelcontextprotocol/server`, `@modelcontextprotocol/hono`,
`@hono/node-server`, `hono` and `zod`); if TypeScript cannot be found the run
exits 1 with the install command. The SDK is checked with `zod` linked in, so
clients that need their own package (such as `axios`) fail verification unless
that package resolves too.

The compiler gets 30 seconds plus 4 seconds per megabyte of generated files,
at most 15 minutes. Set `SPECEMIT_VERIFY_TIMEOUT` to a duration such as
`"10 minutes"` to use an exact limit instead, and `SPECEMIT_VERIFY_MEMORY` to
the compiler's heap in megabytes (for example `8192`) for very large SDKs.
Outputs of 12 MB or more are checked a batch of files at a time, which keeps
memory bounded (the 2,116-file Cloudflare SDK checks within a 2 GB heap) and
gets four times the scaled time limit.
When a limit is reached the run exits 1 and nothing is written, but the
failure says that verification did not complete; it is not a type error:

```text
error: The sdk target failed during verify: Verification did not complete: the type-check was stopped after its 30s time limit (2116 files, 74.0 MB; limit scaled to the output size). This is not a type error; the generated files were not checked. Set SPECEMIT_VERIFY_TIMEOUT to a longer duration, for example "10 minutes", or run without --verify.
  - [error] SDK_TYPECHECK_TIMEOUT: …
```

The codes are `SDK_TYPECHECK_TIMEOUT` and `SDK_TYPECHECK_OUT_OF_MEMORY`
(`MCP_…` and `SCALAR_…` for those targets); a real type error stays
`SDK_TYPECHECK_FAILED`.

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
  format: true,
  openapi: { format: 'both', provenance: false },
  sdk: { client: 'fetch', packageName: 'my-sdk', tests: false },
  scalar: { server: true },
  postman: { folders: 'tags', collection: './api.postman_collection.json' },
  mcp: { transport: 'stdio', readOnly: false, tags: ['pets'] },
  docs: { title: 'Acme API' },
})
```

Each target block takes the same names as its command's options (`sdk`:
`client`, `language`, `packageName`, `tests`, `format`, `groupBy` (also read
by `docs` and `mcp`); `scalar`:
`server`; `postman`: `folders`, `requestNames`, `examples`, `includeAuth`,
`collection`, `syncExamples`, `deleteOrphans`; `mcp`: `transport`, `name`,
`tags`, `excludeTags`, `operations`, `excludeOperations`, `methods`,
`readOnly`, `includeDeprecated`, `baseUrl`, `dockerfile`, `allowLarge`,
`strict`;
`docs`: `title`). `layout` and the keys that go with it are described in
[Packages in a monorepo](#packages-in-a-monorepo).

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

### Packages in a monorepo

In a pnpm, npm, Yarn or Bun workspace, `layout: 'monorepo'` writes the SDK and
the MCP server as two packages of the workspace, and the MCP server uses the
SDK package instead of a copy. Run Specemit from the root of the repository.

```ts
import { defineConfig } from 'specemit'

export default defineConfig({
  layout: 'monorepo',
  input: './openapi.yaml',
  out: './packages/petstore',
  targets: ['sdk', 'docs', 'mcp'],
  sdk: { packageName: '@acme/petstore' },
  mcp: { out: './packages/petstore-mcp', packageName: '@acme/petstore-mcp' },
})
```

| Key               | Meaning in this layout                                                    |
| ----------------- | ------------------------------------------------------------------------- |
| `out`             | SDK package folder; `--out` overrides it                                  |
| `mcp.out`         | MCP package folder, outside the SDK package; needed for the `mcp` target  |
| `mcp.packageName` | Name of the MCP package; needed for the `mcp` target                      |
| `sdk.packageName` | Name of the SDK package; without it, the last run's or one from the title |

The SDK's source is in `src/`, and every other target except `mcp` is in
`references/<target>/`. Both packages are private, have no build and are used
from their TypeScript source. They take the type-check script name and the
TypeScript version most of your packages use, and a `.prettierrc` when the
repository uses Prettier and formatting is on. SDK files start with
`// @ts-nocheck`, so the compiler rules of your apps do not apply inside them;
wrong calls in an app are still errors, and `--verify` still checks the SDK.

Each package has its own manifest. Specemit stops only when a file it needs to
write exists and is not listed there, and leaves every other file, such as your
tests and `node_modules`, alone. `--force` replaces such a file, but never a
`package.json`. With `--json`, `packages` lists the folder and manifest of
each package, and file paths are relative to the package folder.

A generated `package.json` is yours after the first run. Specemit adds entries
that are missing, never changes or removes one, and warns when a value differs
from what the generated code needs (`PACKAGE_JSON_DIFFERS`) or when you need to
install again (`INSTALL_NEEDED`). To rename a package, change the name in the
configuration and in every `package.json` that has it; the run stops and lists
them until they agree.

`mcp` needs a TypeScript SDK with the `fetch` client, generated from the same
specification and with the same `groupBy`; without one, run
`specemit generate`. The Dockerfile option is refused, because an image could not
install the SDK package.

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
