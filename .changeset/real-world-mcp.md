---
'specemit': patch
---

`specemit mcp` no longer fails the whole server for one operation. An operation that cannot become a tool (a binary response, an unsupported request media type, a required parameter with no unambiguous serialization) is skipped with a warning that keeps its code, pointer and operation id; `--json` reports the count as `summary.skipped` and lists each one, and stderr names the first five. The run still fails when no operation is left, when the operation was named with `--operation`, or with the new `--strict` flag (`mcp.strict` in the config). Three defects are mapped instead of skipped: parameters whose names collide get distinct input names while the name sent to the API stays exact (`StartTime<` becomes `startTimeLt`), a path variable with no declared parameter becomes a required string, and an optional parameter that cannot be serialized is left out of its tool.

The MCP tool limit is stated accurately. `--allow-large` accepts more than 100 tools; 500 remains a fixed limit, and the error now reports how many operations were selected and names the flags that narrow the selection (`--tag`, `--operation`, `--method`, `--read-only`, `--exclude-tag`).

`--verify` no longer stops large outputs after a fixed 30 seconds. The limit grows with the output size (30 seconds plus 4 seconds per megabyte, at most 15 minutes), `SPECEMIT_VERIFY_TIMEOUT` sets an exact duration and `SPECEMIT_VERIFY_MEMORY` the compiler's heap in megabytes. Reaching either limit is reported as `SDK_TYPECHECK_TIMEOUT` or `SDK_TYPECHECK_OUT_OF_MEMORY` (`MCP_…`, `SCALAR_…`) with a message that says verification did not complete; it replaces `SDK_TYPECHECK_INTERRUPTED` for these cases.
