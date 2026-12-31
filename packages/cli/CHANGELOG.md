# specemit

## 0.6.2

### Patch Changes

- a5d237a: Generated SDKs and MCP projects type-check on current TypeScript. TypeScript 5.9 and later rejected the bytes that `sdk/resources/resource.ts` passes to `File` and `Blob` (`Type 'Uint8Array<ArrayBufferLike>' is not assignable to type 'BlobPart'`), and TypeScript 7 also rejected the request body and token digest in the MCP project's `src/utils/http.ts`. Both now compile on TypeScript 5.5 and on 7. Runtime behavior does not change; regenerate to get the fix.

## 0.6.1

### Patch Changes

- 069debf: `--json` output stays valid JSON when `--log-level` is on. With `sdk` and `docs` at `info` or `debug`, and `mcp` at `debug`, the log lines of the TypeScript compiler steps were printed on stdout before the JSON, so a script that parsed stdout failed. They now go to stderr, like every other log line. Generated code does not change.

## 0.6.0

### Minor Changes

- 92d315f: Generated files are now formatted, MCP servers gain tools for nested form bodies, and look-alike sibling paths no longer break the SDK.

  - **Formatting.** Every generated code, JSON, Markdown, MDX, YAML and HTML file is formatted with Prettier before it is written, for every target. Prettier ships with Specemit and uses a fixed style (100 columns, two spaces, single quotes, semicolons, trailing commas), so nothing has to be installed and your own Prettier config is not read. The first run after upgrading rewrites nearly every generated file once; the content is the same. Files longer than 2,000,000 characters are written as emitted and listed in one `FORMAT_SKIPPED_LARGE` note, and a file Prettier cannot parse is written as emitted with a `FORMAT_FAILED` warning. The normalized `openapi.json` and the vendored Scalar bundle are written byte for byte. To turn formatting off, pass `--no-format` or set `format: false` in the config file. `--no-format` wins over everything, including `--format biome`; an explicit `--format` flag wins over `format: false`; and `format: false` wins over `sdk.format`. The manifest records the formatter that ran. `sdk --format prettier` now uses the built-in Prettier with Specemit's style: it no longer needs a `prettier` command on your `PATH` and no longer reads your Prettier config. `--format biome` still runs your own `biome`.
  - **MCP.** An operation whose form-urlencoded body has nested objects, arrays or arrays of objects is now a tool instead of being skipped with `MCP_BODY_SHAPE_UNSUPPORTED`. The tool's `body` input describes the nested fields, and the server sends them exactly as the SDK does. For Stripe's `POST` operations this takes the server from 103 tools to 304. A file inside a form-urlencoded or JSON body is still skipped, and the message now says why.
  - **SDK names.** Sibling paths that reduce to one identifier, such as `/items/headers1` and `/items/headers-1`, used to produce two classes called `Headers1Resource` and an SDK that did not compile. One of them now gets a distinct class, schema registry and file name (`Headers11Resource`, `headers11Schemas`, `headers11.ts`) that match its property (`sdk.items.headers11`), in the SDK, the docs and the MCP project. The path whose segment already is the identifier keeps the plain name; otherwise the path that sorts first does. The order of the paths in the document does not matter. Specifications without such paths generate the same names as before.

## 0.5.0

### Minor Changes

- d3f8e4c: Group SDK methods by tag with `--group-by tag`, and a response that does not match its schema now warns instead of failing the call.

  Group by tag (opt-in):

  - `specemit sdk`, `docs` and `mcp` take `--group-by path|tag`. The default, `path`, is what earlier releases did and its output does not change. `tag` puts each method under its first tag alone. It suits APIs whose paths are one dotted segment per operation, such as Slack, where the default gives every operation a group of its own:

    ```ts
    // default (--group-by path)
    await sdk.chatPostMessage.chat.chatPostMessage({ channel, text })
    // --group-by tag
    await sdk.chat.chatPostMessage({ channel, text })
    ```

  - Method names do not change, and neither do MCP tool names. The resource files move with the groups (`resources/chat/chat.ts`), so switching an existing SDK changes its call paths and import paths.
  - Tags that differ only in case, accents or punctuation (`User Groups`, `user_groups`) share one group. An operation without a tag keeps its path-based place, and so does one whose tag gives no name of its own: `default`, digits, emoji, or text with no Latin letter such as `日本語`. A tag named like a member of the client (`client`) gets a numeric suffix and the existing `SDK_RESOURCE_NAME_DISAMBIGUATED` warning.
  - The run reports how many operations were grouped each way, and which tags gave no name, as the note `SDK_GROUPED_BY_TAG`. `generate` reports it once for the run.
  - Set `sdk: { groupBy: 'tag' }` in `specemit.config.ts` to use it for `generate`. `docs` and `mcp` read the same key, so the examples in the docs and the SDK inside the MCP project match the SDK.

  Response validation default (behavior change):

  - `validateResponses` now defaults to `'warn'`, where it used to default to `'throw'`. A success response that does not match its schema is returned as received, and the mismatch is reported once per call through the client's `logger.warn`, which is `console.warn` unless you pass a `logger`. Real APIs stray from their specifications, and a correct call no longer fails for it (GitHub's `GET /repos/{owner}/{repo}` returns a `homepage` that its own specification rejects, for example). The returned value may then not match its TypeScript type.
  - To get the old behavior back, set it on the client, or for one call:

    ```ts
    const sdk = new SdkClient({ baseUrl, validateResponses: 'throw' })
    await sdk.pet.getPetById({ petId: 1 }, { validateResponses: 'throw' })
    ```

  - The warning passes at most five issues to the logger; its message states the total.
  - A `logger` that is a class instance (pino, winston) now works: its methods are called on the logger itself. A logger without `warn` falls back to `console.warn`, and a logger that throws never fails the call.
  - A generated MCP server is not affected: it sets `'throw'` on its own SDK client, so a tool still reports a mismatching body as `API_RESPONSE_INVALID`.
  - You need to regenerate the SDK to get the new default. An SDK generated by an earlier release keeps `'throw'`.

  Also fixed, in every grouping: when an untagged operation and a tagged one landed in the same resource class with the same method name (`GET /chat` beside `GET /chat/x` tagged `chat`), the class declared the method twice and did not compile. The untagged one now gets a numeric suffix and a `public-name-collision-resolved` warning.

- 5801e5d: Importing Swagger 2.0 documents and Postman collections keeps more of what the source says. Regenerate to pick these up; some generated method names change, see the last two points.

  - **Swagger 2.0 request media types.** An operation whose body is a shared parameter (`$ref: '#/parameters/...'`) now keeps its own `consumes` media types; they used to be replaced by `application/json` (every Kubernetes PATCH lost its patch media types). When operations that share one body parameter consume different types, each gets its own request body, reported as `SWAGGER_BODY_PARAMETER_INLINED`. A `consumes` that is empty or lists only wildcards counts as undeclared, and an empty one no longer costs the body its schema.
  - **SDK request content type.** A JSON type such as `application/merge-patch+json` or `application/vnd.api+json` is now sent under its own name instead of `application/json`. When an operation lists several types the method sends `application/json` if listed, else `application/merge-patch+json`, else the first other JSON type, with `application/json-patch+json` last because its body is an array; so a Kubernetes PATCH sends a merge patch. The method's documentation names the other JSON types, which you can send for one call with a `Content-Type` header, and lists non-JSON types only as accepted by the API.
  - **Postman API key auth.** `apikey` auth keeps the key name and location the collection gives (`X-API-Key`, header or query). It used to become a header named `api_key`, so generated SDKs and MCP servers sent the wrong header.
  - **Postman credentials sent as request fields.** An `Authorization` header, or a header or query parameter with a known credential name (`X-API-Key`, `access_token`, `token` and similar; not `X-CSRF-Token` or paging tokens), becomes a security scheme: `Bearer` and `Basic` values give HTTP schemes, anything else an `apiKey` scheme with the same name. It applies to the whole document when every request carries it, otherwise to the operations that do; credentials one request sends are required together, and a credential only some merged requests send is optional. The field used to be removed with nothing in its place, so the generated MCP server could not authenticate. The `POSTMAN_CREDENTIAL_REDACTED` diagnostic now names the scheme.
  - **Secrets in Postman JSON bodies.** A literal value under a credential name inside a raw JSON request body (`client_secret`, `password`, `token`, `api_key`, `refresh_token`, `private_key` and similar, at any depth) is replaced with a `{{SPECEMIT_…}}` placeholder in examples and every other output, and reported as `POSTMAN_CREDENTIAL_REDACTED`. Values that are already Postman variables stay. The token of a literal `Bearer …` header is also removed where it appears on its own.
  - **Postman requests that share a method and path** still become one operation, but:
    - when the requests have different names the operation is named from its method and path, for example `postPaymentRequest`. **This renames the method and MCP tool** for anyone who generated from such a collection with 0.4.x, where it carried one request's name (`voidAtransaction`). Requests that share one name keep it.
    - the JSON body schema is the union of the requests' fields instead of a bare object (a field is required only if two or more different bodies were seen and all of them send it; nothing inside an array is required), and every request is kept as a named example.
    - the description keeps its text and lists the original request names, and the merge diagnostics say how many requests were combined and what the operation is called.
  - **Method names keep a lone capital `A` as its own word. This can rename generated methods**, for OpenAPI documents as well as Postman collections: an identifier with a single capital `A` between a lower-case letter and a capitalized word used to fold it into the next word. `Void a transaction` now gives `voidATransaction` (was `voidAtransaction`); in the Zoom API `removeAChannelMember` (was `removeAchannelMember`) and `deleteABlockedList` (was `deleteAblockedList`), 23 methods in all; in the Cloudflare API `startTrackRecordingForAMeeting`. The rule cannot tell the article from any other lone `A`, so an id such as `getDnsARecord` (was `getDnsArecord`) changes too. Runs of capitals such as `getAPIKey` are not affected.

- 24de3ec: Generated examples now run, MCP tools are named and described properly, and several outputs are renamed. Read the list of renames before upgrading.

  Renames you may need to act on:

  - SDK parameter names. Parameters whose wire names differ only by an operator or a location no longer get `1`, `2` suffixes. Twilio's `DateSent`, `DateSent<`, `DateSent>` were `dateSent`, `dateSent1`, `dateSent2` and are now `dateSent`, `dateSentLt`, `dateSentGt`; the same applies to `StartTime`, `EndTime`, `DateCreated` and the other Twilio date filters. A path and a query parameter that share a name become `id` and `idQuery`. The names sent on the wire do not change, and each rename is listed in a new `SDK_PARAMETER_NAME_DISAMBIGUATED` warning.
  - MCP tool names. For a contract without `operationId`s a tool is now named like the SDK method (`getDrip`) instead of carrying a hash (`getDrip6220Efaa81E2`). The hash stays only when two operations would get the same name. A name longer than 64 characters is cut to 64 and ends in a short hash. An `operationId` that every resource class already has as a method (`get`, `delete`, `options`, `getHeaders`) names its tool like the SDK method, `delete1`, so the project compiles.
  - MCP server name. The default project and server name is the API title as a slug followed by `-mcp` (`tabby-api-reference-mcp`) instead of `generated-api-mcp`. `--name` and `mcp.name` still win.
  - MCP environment variables. A security scheme whose name already ends in the credential kind no longer repeats it: `SPECEMIT_API_KEY_KEY` is now `SPECEMIT_API_KEY`.
  - README title. The SDK README starts with `# <API title> SDK` instead of `# SdkClient SDK`.
  - Diagnostic codes. The `sdk` and `docs` steps report a response constraint they cannot enforce as `SCHEMA_OUTPUT_CONSTRAINT_NOT_ENFORCED`; `MCP_OUTPUT_SCHEMA_DEGRADED` is now only reported by `mcp`.

  Examples:

  - Form and multipart examples use the real input key `body` instead of `formData`.
  - Example values pass the SDK's own input validation, with two exceptions: a request body that is a `oneOf` or `anyOf` is shown as documented, and an object nested more than four levels deep in a sampled body can be left empty. Otherwise values follow `format`, `pattern`, `enum`, `minimum`/`maximum` and `minLength`/`maxLength`, and a description is never used as a value. When no valid value can be built, or a `pattern` is too costly to check, the example shows a comment instead of a wrong literal.
  - The README and the SDK configuration page show the authentication the contract declares (bearer, basic, API key in a header or in the query, OAuth 2) and no credentials when it declares none.

  MCP:

  - Deprecated operations that are left out are counted in `skipped` and reported once, with the `--include-deprecated` flag.
  - A tool's description is the operation's description, else its summary, else a sentence built from the method and path. It is never empty.

  SDK:

  - A response sent as `text/event-stream` is returned as text instead of failing JSON validation. The SDK still has no streaming API; a warning names the operations concerned, and the method comment and README say what is returned.
  - A `pattern` with a backslash (`^\d{5}$`) on a parameter or an inline body or response field was escaped twice in the validator and rejected every valid value. It is now enforced as written.
  - An inline dictionary whose values are a `$ref` validates each value against the referenced schema.
  - Shared types print an index signature as `[key: string]: T` instead of a property named `"[key: string]"`. Beside declared properties the value type is `unknown`, so the type compiles whatever the properties are.
  - A relative server URL (`/api/v3`) gives a warning that asks for an absolute `baseUrl`.

  Diagnostics:

  - The findings about missing or rewritten `operationId`s are grouped into one entry each, with a count and examples.
  - Specification diagnostics keep their JSON pointer in `--json` output, and SDK diagnostics use valid JSON pointers (`/paths/~1pets~1{id}/get`).

  Postman export:

  - A server URL ending in `/`, or that is only `/`, no longer gives `//` in request URLs.
  - The variables used by the collection's authentication are declared, with empty values.
  - An operation with two tags is written once, under its first tag.
  - Request names are trimmed.

- da9373e: The generated SDK's request and response handling now follows the OpenAPI document. Regenerate to pick these up.

  - **Redirects are followed by default.** The transport used to refuse every redirect, so any 3xx response threw `ApiError`. There is a new client option and per-call option `redirect: 'follow' | 'manual'`, default `'follow'`. With `'manual'`, a 3xx status the operation declares resolves with a `RedirectResult` (`status`, `location`, `url`) and any other 3xx throws `ApiError` as before. If your code relied on a 3xx throwing, set `redirect: 'manual'`. `fetch` does not send `Authorization` or `Cookie` to another origin when it follows a redirect, but it forwards other headers, such as a custom API key header. The `xhr` and `angular` clients, and `axios` in a browser, always follow redirects. Generated MCP servers keep refusing redirects.
  - **Form bodies and query parameters follow `style` and `explode`.** Form-urlencoded bodies honor the media type's `encoding` object: `deepObject` sends `address[city]=Riyadh` and `expand[0]=sources`, `form` with `explode` repeats an array's key, and `form` without it joins values with commas (`pipeDelimited` and `spaceDelimited` with their own delimiter). A nested object with no declared encoding is sent in bracket notation; it used to be sent as `[object Object]`. Query parameters declared `deepObject` are sent that way, and a query object declared `style: form, explode: true` is now sent as `a=1&b=2` as the specification says, where it used to be sent as `filter[a]=1&filter[b]=2`.
  - **Multipart file fields accept files.** A `format: binary` field of a `multipart/form-data` body takes a `Blob` or `File` (sent as a file part), the base64 wrapper `{ base64, filename, contentType }`, or a plain string as before. Arrays of files work too, as do nullable file fields, OpenAPI 3.1 fields declared with `contentMediaType` or `contentEncoding: binary`, and bodies composed with `allOf`. The input type matches.
  - **Response bodies.** An empty body resolves to `undefined`, or to `null` when the operation declares no response body, where a 200, 201 or `HEAD` with a JSON content type used to throw a raw `SyntaxError`; an empty body is no longer a response validation failure. A success response whose JSON cannot be parsed throws the new `ResponseParseError`, an `ApiError` with the status, the URL and the raw text. XML, NDJSON and form-encoded bodies are returned as text, a body without a `Content-Type` is parsed as JSON when possible and returned as text otherwise, and other media types are returned as a `Blob`; all of these used to come back as `null`.
  - **Headers.** `Accept` is built from the media types the operation declares for its success responses, JSON first, or `*/*` when it declares none; it used to be `application/json` for every request. Raw `sdk.client` calls send `application/json, */*;q=0.8`. For `Accept`, a header passed for one call wins, then one set in the client headers, then the operation's. A `Content-Type` passed for one call is now sent as given; it used to be overwritten. A `Content-Type` set in the client headers does not replace the content type a request body determines; it applies only to a request without a body.

### Patch Changes

- 7c0a535: Follow-ups to the 0.4.1 review: a nested resource can no longer break the SDK build, JSON bodies declared with `*/*` are sent as JSON, docs pages show the contract's own authentication, and more examples pass the SDK's validation.

  Renames you may need to act on:

  - Nested resource names. A namespace class that has a resource of its own (`/items` beside `/items/headers`) extends that resource, so a nested resource cannot be named like a member the class already has: a member of the generated `Resource` base class (`headers`, `query`, `client`, `options`, `logger`, `interceptors`, `fetch`, `get`, `post`, `put`, `patch`, `delete`, `head`, `trace` and the rest), or an operation of that resource. Such a property gets the next free numeric suffix, where the SDK used to fail to compile (TS2416): `/items/headers` was `sdk.items.headers` and is now `sdk.items.headers1`, or `sdk.items.headers2` when a sibling resource is already called `headers1`. A namespace without a resource of its own extends nothing and keeps every nested name (`sdk.reports.headers`), and so does a top-level namespace (`sdk.headers`).
  - A top-level namespace called `client` is generated as `sdk.client1`, with the class `ClientNamespace`, because the entry class already has `client`.
  - Each rename is reported as the warning `SDK_RESOURCE_NAME_DISAMBIGUATED`, which names both spellings. File names and MCP tool names do not change.
  - Operation names. The list of names an operation cannot take now covers every member of the base class, not only its public methods. An operation whose name would be `getQuery`, `setQuery`, `clearQuery`, `getAuthHeaders`, `setAuthHeaders`, `clearAuthHeaders`, `validateResponse`, `resolveServerUrl`, `headers`, `query`, `client` or another base member gets a trailing `1` in the SDK and as an MCP tool name, as `getHeaders` already did.

  SDK:

  - A request body declared only under `*/*` (or Swagger 2.0 `consumes: ['*/*']`) whose schema is an object, an array or a `oneOf`/`anyOf` of those is sent as `application/json`. It used to be sent as a binary body with `Content-Type: */*`, which servers reject (241 Kubernetes `PUT` and `POST` methods). A body without a schema, or with `type: string, format: binary`, is still sent as binary. A concrete type listed beside `*/*` is the one sent, and a partial range such as `multipart/*` is left as declared.
  - An object that declares properties next to `additionalProperties: { $ref }` keeps its declared properties in the shared type and in the validator of an inline parameter or response. Other keys are still validated against the referenced schema.

  Docs and README:

  - The docs pages and the docs preview show the authentication the contract declares, the same sample the README shows. For a contract that declares security only on its operations, all of them sample the first secured operation in document order. A public API gets no credentials in any sample.
  - `WITH_CREDENTIALS` and `CREDENTIALS` appear in the README and docs configuration samples only when the contract uses cookie authentication.

  Examples:

  - A request body that is a `oneOf` or `anyOf` is completed for one member: the one a discriminator names (through its `mapping`, or by schema name without one), else the first one the documented value fits, else the first of the same JSON type. When a `oneOf` value clearly follows one member, keys that only another matching member requires are dropped; the discriminator property and the documented values of an example that fits no member are kept.
  - Required members of objects nested in arrays are filled even below the sampling depth (SendGrid `personalizations[].to[]` was `[{}]`).

  MCP:

  - A form-urlencoded body writes a nested object in bracket notation (`address[city]=Riyadh`), as the SDK does. It used to send the member names without the parent key.
  - An operation whose form-urlencoded body declares an `encoding` becomes a tool and is serialized by the declared `style` and `explode`, exactly like the SDK method (`expand[0]=a` for `deepObject`, `scopes=read,write` for `explode: false`). Such operations used to be skipped with `MCP_BODY_ENCODING_UNSUPPORTED`, which now applies to other media types only.
  - A `null` field of a multipart or form-urlencoded body is left out. It used to be sent as the text `null`.

  Postman import:

  - The JSON body of a request that is not merged with another one gets a schema inferred from its example instead of a bare `{ type: object }`.
  - A raw body that is a JSON object or array is imported as `application/json` even when the request has no `Content-Type` header and no JSON language marker. It used to become `text/plain`.
  - A JSON member or XML element with a credential name (`client_secret`, `access_token`, `password` and the like) in a saved response body is replaced with a placeholder, as in request bodies, and reported as `POSTMAN_CREDENTIAL_REDACTED`. A value of eight or more characters that is neither a number nor a mask such as `********` is also replaced wherever else the collection repeats it.

  Not changed: the legacy client template is not emitted by the CLI and was left unchanged.

- 57df7ac: Generated validators now follow JSON Schema for inline object schemas, in requests and responses:

  - A plain `type: object` schema accepts any JSON values. It used to accept only empty-object values, so fields such as SendGrid `dynamic_template_data` could not be sent.
  - `additionalProperties: true` next to `properties` no longer adds a required key named `[key: string]`; the object is validated as a loose object with its declared properties.
  - An inline object accepts undeclared keys unless its schema says `additionalProperties: false`, and `additionalProperties: <schema>` validates their values. Named component schemas already behaved this way. The SDK's own input object (`body` plus the named parameters) still rejects unknown keys.
  - An OpenAPI 3.0 schema with `nullable: true` and an `enum` without `null` now accepts `null`, as its generated type already said. The repair is reported as `OPENAPI_NULLABLE_ENUM_NULL_ADDED`. For an OpenAPI 3.1 schema whose `type` lists `null` while its `enum` does not, the generated type no longer includes `null`, matching the validator.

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
