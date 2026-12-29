/**
 * The `--group-by` flag shared by the commands that emit the SDK or describe
 * its call paths: `sdk`, `docs` and `mcp`. Each command passes the parsed
 * value to its resolver in `target-options.ts`, which falls back to
 * `sdk.groupBy` in the configuration file and then to `path`, so the SDK, the
 * documentation and the MCP project of one output folder agree. `generate`
 * has no per-target flags and reads the configuration file only.
 */
import { Flag } from 'effect/cli'
import { SdkGroupBy } from '../targets/sdk.schemas'

/** `--group-by <path|tag>`; unset when the flag is not passed. */
export const groupByFlag = Flag.Literals('group-by', SdkGroupBy.literals).pipe(
  Flag.withDescription(
    'How SDK methods are grouped: path (first path segment and tag) or tag (first tag only, sdk.<tag>.<method>) (default: path, or "sdk.groupBy" in the config)',
  ),
  Flag.optional,
)
