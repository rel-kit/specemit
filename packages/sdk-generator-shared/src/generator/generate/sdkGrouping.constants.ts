/**
 * Names shared by the parser, the SDK emitter, the MCP generator and the CLI
 * for SDK grouping (issue 62): the service name of an untagged operation and
 * the two diagnostic codes grouping can raise. They live in a module without
 * imports so that `oopUtils.ts` and `sdkGrouping.ts`, which import each
 * other's neighbours, can both read them. Pure data.
 */

/** Service name the parser gives an operation that carries no tag. */
export const untaggedServiceName = 'Default'

/** Code of the note that counts the operations grouped by tag and by path. */
export const tagGroupingSummaryCode = 'SDK_GROUPED_BY_TAG'

/** Code of the warning for an operation method renamed because another method of its class has the name. */
export const methodRenameCode = 'public-name-collision-resolved'
