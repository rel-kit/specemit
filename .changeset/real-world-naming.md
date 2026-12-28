---
'specemit': patch
---

Generated SDK names now agree everywhere and are unique. The input and response type of an operation is named once, so `types/tree.ts`, the resource classes and the entrypoint import exactly what the resource type files declare (paths such as `/links/{n}/{offset}` and names that collide with a schema no longer fail `--verify`), and two operations whose names collide get distinct numbered names instead of a duplicate export. An operation with several tags, including a Postman request repeated in several folders, is generated once under its first tag. A schema that requires a property and narrows it in every `oneOf` branch declares that property once. A failed `sdk --verify` reports `SDK_TYPECHECK_FAILED` (the `mcp` target keeps `MCP_TYPECHECK_FAILED`), and a rejected generation lists its issues as separate diagnostics, the first 20 followed by a summary.
