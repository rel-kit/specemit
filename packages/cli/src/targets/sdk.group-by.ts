/**
 * How the `sdk`, `docs` and `mcp` targets record the `groupBy` option in the
 * manifest. The three targets spread the result into the `options` of their
 * `TargetPlan`. The default (`path`) is left out, so the manifest of a run
 * that does not use the option is byte for byte what earlier releases wrote;
 * `tag` is recorded because it changes file paths and call paths.
 */
import type { SdkGroupBy } from './sdk.schemas'

/**
 * Build the manifest entry of the grouping option.
 * @param groupBy - Effective grouping after flag → config → default.
 * @returns `{ groupBy: 'tag' }` for tag grouping; an empty object for the default.
 */
export const recordedGroupBy = (
  groupBy: typeof SdkGroupBy.Type,
): { readonly groupBy?: 'tag' } => (groupBy === 'tag' ? { groupBy } : {})
