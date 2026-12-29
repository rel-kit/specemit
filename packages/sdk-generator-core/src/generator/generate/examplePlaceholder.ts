/**
 * Marks an example value the generator could not produce. When a schema asks
 * for a string no sample satisfies (for instance a `pattern` with a
 * look-ahead), `exampleScalars.ts` stores a placeholder instead of a
 * literal the SDK's own validator would reject, and `sdkUsageSnippet.ts`
 * prints it as a `// key: <hint>` comment line in the example call. The marker
 * is a string with a prefix no contract value starts with, so it travels
 * through the JSON example tree without a second value type.
 */

/** Prefix of a placeholder; it starts with NUL, which no sampled or documented value does. */
const placeholderPrefix = '\u0000specemit-example-placeholder:'

/**
 * Build the marker for a value the reader has to supply.
 * @param hint - What the value must look like, such as `string matching ^AC[0-9a-f]{32}$`; line breaks are flattened.
 * @returns The marker string to store where the value would be.
 */
export const examplePlaceholder = (hint: string): string =>
  `${placeholderPrefix}${hint.replace(/\s+/g, ' ').trim()}`

/**
 * Read the hint of a placeholder marker.
 * @typeParam T - Type of the value at the call site: a contract value in the walk, an untyped literal in `sdkUsageSnippet.ts`; it is only narrowed to a string here.
 * @param value - Any example value.
 * @returns The hint when the value is a placeholder, otherwise `undefined`.
 */
export const placeholderHint = <T>(value: T): string | undefined =>
  typeof value === 'string' && value.startsWith(placeholderPrefix)
    ? value.slice(placeholderPrefix.length)
    : undefined
