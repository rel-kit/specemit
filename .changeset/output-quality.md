---
'specemit': minor
---

Generated examples now run, MCP tools are named and described properly, and several outputs are renamed. Read the list of renames before upgrading.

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
