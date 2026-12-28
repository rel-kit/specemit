/**
 * Decides which service owns an operation. OpenAPI lets an operation carry
 * several tags, but the generated SDK declares one method and one pair of
 * input/response types per operation: emitting the operation once per tag
 * redeclares those types in every tag's resource file and breaks the barrel
 * with duplicate identifiers (Slack tags each method twice, for example
 * `admin.apps` and `admin`). The v2 and v3 `getServices` parsers call
 * `operationOwnerTags`, so the first tag owns the operation and later tags do
 * not create a second copy.
 */

/** Service name of operations that carry no tag. */
const untaggedService = 'Default'

/**
 * Select the tags an operation is parsed under.
 * @param tags - The operation's `tags`, in document order; absent or empty for an untagged operation.
 * @returns A single-element list: the first tag, or `Default` for an untagged operation.
 */
export const operationOwnerTags = (
  tags: readonly string[] | undefined,
): readonly [string] => [tags?.[0] ?? untaggedService]
