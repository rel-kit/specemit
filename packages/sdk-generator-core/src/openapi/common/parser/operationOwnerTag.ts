/**
 * Decides which service owns an operation. OpenAPI lets an operation carry
 * several tags, but the generated SDK declares one method and one pair of
 * input/response types per operation: emitting the operation once per tag
 * redeclares those types in every tag's resource file and breaks the barrel
 * with duplicate identifiers (Slack tags each method twice, for example
 * `admin.apps` and `admin`). The v2 and v3 `getServices` parsers call
 * `operationOwnerTags`, so the first tag owns the operation and later tags do
 * not create a second copy. They also call `withOperationSource`, which
 * records on the parsed operation the tag as the document spells it and the
 * operation's position in the document; SDK grouping reads both.
 */
import type { Operation } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { untaggedServiceName } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'

/**
 * Select the tags an operation is parsed under.
 * @param tags - The operation's `tags`, in document order; absent or empty for an untagged operation.
 * @returns A single-element list: the first tag, or `Default` for an untagged operation.
 */
export const operationOwnerTags = (
  tags: readonly string[] | undefined,
): readonly [string] => [tags?.[0] ?? untaggedServiceName]

/**
 * Record where a parsed operation came from.
 * @param operation - Operation as `getOperation` built it.
 * @param tags - The operation's `tags`, in document order; absent or empty for an untagged operation.
 * @param documentIndex - Zero-based position of the operation in the document.
 * @returns A copy carrying `documentIndex` and, for a tagged operation, `ownerTag`: its first tag unchanged.
 */
export const withOperationSource = (
  operation: Operation,
  tags: readonly string[] | undefined,
  documentIndex: number,
): Operation => ({
  ...operation,
  documentIndex,
  ...(tags?.[0] === undefined ? {} : { ownerTag: tags[0] }),
})
