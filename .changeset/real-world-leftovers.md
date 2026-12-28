---
'specemit': minor
---

Generated SDKs have a `validateResponses` option: `'throw'` (the default), `'warn'` or `'off'`. Set it on the client (`new SdkClient({ validateResponses: 'warn' })`, or later with `setConfig`) or for one call in the request options. `'warn'` returns the response body as received and reports the validation issues through the client's `logger.warn`; `'off'` returns the body without checking it. The option is generated for every HTTP client (`fetch`, `node`, `axios`, `xhr`, `angular`).

A response that does not match its schema now rejects with `ResponseValidationError`, exported from the SDK, instead of a bare `ZodError`. It is an `Error` that carries the method name (`operation`), the Zod issues (`issues`), the response body as received (`response`) and the original `ZodError` (`cause`). Code that checks `error instanceof ZodError` after an SDK call must check `ResponseValidationError` instead; code that reads `error.issues` keeps working. Generated MCP servers still report `API_RESPONSE_INVALID` for these responses.

The generated SDK `README.md` and SDK configuration docs now use a call your client really exposes (for example `sdk.store.getInventory()` for Petstore) instead of a fixed `sdk.api.pet.getPetById(...)` sample, and they document `validateResponses`.

`specemit postman` no longer fails on a path item with `servers: []` (the Lean accounts API). When the converter cannot build a collection, `POSTMAN_CONVERSION_FAILED` now carries the converter's reason and, when one path alone causes it, that path's JSON Pointer.

`specemit convert` no longer fails with `Archive exceeds 50 MiB` on very large specifications (Cloudflare, 32 MiB). The 50 MiB limit now applies only to zip archives the library returns in memory; files written to a folder by `convert`, `postman`, `scalar`, `mcp`, `sdk` and `docs`, and the files checked by `--verify`, are not size-limited. An oversized archive reports `ARCHIVE_TOO_LARGE` with the total size and the largest file. A `convert` failure reports the phase `openapi-serialize` instead of `postman-export`.
