# specemit

## 0.4.1

### Patch Changes

- aa112de: `--verify` now type-checks very large outputs (12 MB of generated files or more) a batch of files at a time, so memory stays bounded. The Cloudflare SDK (2,116 files), which needed more than 4 GB in one compiler process, now checks within a 2 GB heap. Smaller outputs are checked exactly as before, and errors are reported in the same form.

## 0.4.0

### Minor Changes

- 37438e7: Name operations of a Postman collection from their request names. A request called "List Invoices" now generates the SDK method and MCP tool `listInvoices` instead of a name built from the method, the path and a hash (`getInvoicesDadc6E06C180`). Names shared by two requests, URLs, variables and names with letters outside ASCII keep the previous hashed name. SDK methods and MCP tools generated from a Postman collection are renamed by this change.

## 0.3.0

### Minor Changes

- d65a9d9: Generated SDKs have a `validateResponses` option: `'throw'` (the default), `'warn'` or `'off'`. Set it on the client (`new SdkClient({ validateResponses: 'warn' })`, or later with `setConfig`) or for one call in the request options. `'warn'` returns the response body as received and reports the validation issues through the client's `logger.warn`; `'off'` returns the body without checking it. The option is generated for every HTTP client (`fetch`, `node`, `axios`, `xhr`, `angular`).

  A response that does not match its schema now rejects with `ResponseValidationError`, exported from the SDK, instead of a bare `ZodError`. It is an `Error` that carries the method name (`operation`), the Zod issues (`issues`), the response body as received (`response`) and the original `ZodError` (`cause`). Code that checks `error instanceof ZodError` after an SDK call must check `ResponseValidationError` instead; code that reads `error.issues` keeps working. Generated MCP servers still report `API_RESPONSE_INVALID` for these responses.

  The generated SDK `README.md` and SDK configuration docs now use a call your client really exposes (for example `sdk.store.getInventory()` for Petstore) instead of a fixed `sdk.api.pet.getPetById(...)` sample, and they document `validateResponses`.

  `specemit postman` no longer fails on a path item with `servers: []` (the Lean accounts API). When the converter cannot build a collection, `POSTMAN_CONVERSION_FAILED` now carries the converter's reason and, when one path alone causes it, that path's JSON Pointer.

  `specemit convert` no longer fails with `Archive exceeds 50 MiB` on very large specifications (Cloudflare, 32 MiB). The 50 MiB limit now applies only to zip archives the library returns in memory; files written to a folder by `convert`, `postman`, `scalar`, `mcp`, `sdk` and `docs`, and the files checked by `--verify`, are not size-limited. An oversized archive reports `ARCHIVE_TOO_LARGE` with the total size and the largest file. A `convert` failure reports the phase `openapi-serialize` instead of `postman-export`.

### Patch Changes

- 55dffa9: Accept more real-world specifications. OpenAPI 3.2 documents now load and are normalized to OpenAPI 3.1, with a diagnostic for each 3.2-only construct that is dropped. Conformance findings that do not stop generation (OpenAI, Kubernetes, DigitalOcean, Vercel, Cloudflare) are reported as warnings that name the failed rule and its pointer instead of rejecting the document. Array-form `items` (draft-04 tuples, as in the Slack Web API) is normalized to `prefixItems` and generated as a tuple validator.
- 8b13846: `specemit mcp` no longer fails the whole server for one operation. An operation that cannot become a tool (a binary response, an unsupported request media type, a required parameter with no unambiguous serialization) is skipped with a warning that keeps its code, pointer and operation id; `--json` reports the count as `summary.skipped` and lists each one, and stderr names the first five. The run still fails when no operation is left, when the operation was named with `--operation`, or with the new `--strict` flag (`mcp.strict` in the config). Three defects are mapped instead of skipped: parameters whose names collide get distinct input names while the name sent to the API stays exact (`StartTime<` becomes `startTimeLt`), a path variable with no declared parameter becomes a required string, and an optional parameter that cannot be serialized is left out of its tool.

  The MCP tool limit is stated accurately. `--allow-large` accepts more than 100 tools; 500 remains a fixed limit, and the error now reports how many operations were selected and names the flags that narrow the selection (`--tag`, `--operation`, `--method`, `--read-only`, `--exclude-tag`).

  `--verify` no longer stops large outputs after a fixed 30 seconds. The limit grows with the output size (30 seconds plus 4 seconds per megabyte, at most 15 minutes), `SPECEMIT_VERIFY_TIMEOUT` sets an exact duration and `SPECEMIT_VERIFY_MEMORY` the compiler's heap in megabytes. Reaching either limit is reported as `SDK_TYPECHECK_TIMEOUT` or `SDK_TYPECHECK_OUT_OF_MEMORY` (`MCP_…`, `SCALAR_…`) with a message that says verification did not complete; it replaces `SDK_TYPECHECK_INTERRUPTED` for these cases.

- 3e735f7: Generated SDK names now agree everywhere and are unique. The input and response type of an operation is named once, so `types/tree.ts`, the resource classes and the entrypoint import exactly what the resource type files declare (paths such as `/links/{n}/{offset}` and names that collide with a schema no longer fail `--verify`), and two operations whose names collide get distinct numbered names instead of a duplicate export. An operation with several tags, including a Postman request repeated in several folders, is generated once under its first tag. A schema that requires a property and narrows it in every `oneOf` branch declares that property once. A failed `sdk --verify` reports `SDK_TYPECHECK_FAILED` (the `mcp` target keeps `MCP_TYPECHECK_FAILED`), and a rejected generation lists its issues as separate diagnostics, the first 20 followed by a summary.
- bdb27c2: `sdk`, `docs` and `mcp` no longer fail on JSON Schema keywords the generator cannot express exactly. Annotations such as `contentEncoding` and `contentMediaType` are ignored; a schema without `type` takes the type its sibling keywords or `enum` values imply; `not`, `propertyNames` and `dependentRequired` are enforced by the generated validators; other narrowing keywords (`patternProperties`, `if`/`then`/`else`, `unevaluatedProperties`, `contains`), response `links` and `callbacks` are left out and reported as warnings with a code and JSON Pointer in the command result. Shared Swagger 2.0 body parameters (Kubernetes) now become the operation's request body, a parse failure names its cause and location, inline enums on properties named `default` or `object` get a valid type name, and types used only through a dictionary's values are declared.

## 0.2.0

### Minor Changes

- 3402a81: `specemit preview` no longer needs Blume. The preview site ships with the package, starts immediately, installs nothing and shows edits when you reload the page. `--install` is gone.

  The Docs view lists every resource with its operations and has search, diagrams and an "On this page" list; it also works on narrow screens. Scalar uses the full width, MCP starts with steps to build the server and connect a client, and Postman starts with the collection download. The SDK view is gone; SDK usage is on the SDK Overview and operation pages.

  `specemit docs` writes Markdown pages and `meta.json` navigation to `docs/reference/` instead of Blume pages. Operation pages moved to `docs/reference/(api)/<tag>/`; update links that point to them. Every page compiles as MDX, also when your specification holds text such as `{id}` or `<token>`. The `--base-path` and `--no-blume-config` options and the `docs.basePath` and `docs.blumeConfig` settings are removed: delete them from `specemit.config.ts`, which otherwise fails with exit code 2.

  `specemit init` no longer adds `.specemit/` to `.gitignore`; you can delete that folder.

  `specemit preview --build` never replaces a file, the project folder, the generated output or a folder that holds anything Specemit did not build, even with `--force`. `--force` only replaces the files of an earlier build, which it lists in `preview-files.json`; delete a site built by an older version yourself.

## 0.1.1

### Patch Changes

- 5029bbe: The npm package now links to its homepage, source repository and issue tracker.
