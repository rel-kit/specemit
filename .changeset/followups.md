---
'specemit': patch
---

Follow-ups to the 0.4.1 review: a nested resource can no longer break the SDK build, JSON bodies declared with `*/*` are sent as JSON, docs pages show the contract's own authentication, and more examples pass the SDK's validation.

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
