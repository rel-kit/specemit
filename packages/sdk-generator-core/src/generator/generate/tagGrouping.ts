/**
 * Applies the generator option `grouping` to parsed operations (issue 62).
 * With `tag` an operation lives under its first tag as a single resource,
 * `sdk.chat.chatPostMessage`, where the default (`path`) places it by its
 * first path segment and tag, `sdk.chatPostMessage.chat.chatPostMessage`.
 *
 * `postProcessClient` calls `applySdkGrouping` once, after operation names are
 * final within each service and before `assignSdkResourcePaths` chooses the
 * property names. In `tag` mode it stamps `Operation.sdkGroupName` with the
 * name `tagGroupName` (shared package) gives the operation's first tag. An
 * operation without a tag, or whose tag gives no name (`default`, digits,
 * emoji, text with no Latin letter), gets no stamp and keeps its path-based
 * place. Everything that prints a file path or a call path reads the stamp
 * through `getOperationNamespaceName` and `getOperationResourceName`, so
 * nothing else knows the option.
 *
 * In both modes it then calls `disambiguateSharedResources`, because a class
 * can hold operations of two services. `tag` mode adds one `info` note,
 * `SDK_GROUPED_BY_TAG`, with the counts and the tags that gave no name. The
 * functions mutate the operations they are given, return the issues and throw
 * nothing; `path` mode stamps nothing.
 */
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import type {
  Operation,
  Service,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import {
  tagGroupName,
  tagGroupingSummaryCode,
  type SdkGrouping,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping'
import { disambiguateSharedResources } from './sharedResourceMethods'
import type { TagGroupingCounts } from './tagGrouping.types'

/** How many unusable tags the note names before it says how many more there are. */
const namedTagLimit = 5

/**
 * Print a count with its noun.
 * @param count - Number of things.
 * @param noun - Singular noun; its plural adds `s`.
 * @returns `1 resource`, `2 resources`, `0 resources`.
 */
const counted = (count: number, noun: string): string =>
  `${count} ${noun}${count === 1 ? '' : 's'}`

/**
 * List the tags that gave no group name.
 * @param tags - Distinct tags, in document order.
 * @returns The first few in quotes, then `and N more` when there are others.
 */
const namedTags = (tags: readonly string[]): string => {
  const shown = tags.slice(0, namedTagLimit).map((tag) => `"${tag}"`)
  const rest = tags.length - shown.length
  return [...shown, ...(rest > 0 ? [`${rest} more`] : [])].join(', ')
}

/**
 * Write the sentence of the grouping note.
 * @param counts - Outcome of the stamping pass.
 * @returns How many operations were grouped into how many resources, then who kept a path-based place and why: operations without a tag, and operations whose tag gave no name, with those tags.
 */
export const tagGroupingMessage = (counts: TagGroupingCounts): string => {
  const { grouped, groups, untagged, unusable, unusableTags } = counts
  const total = grouped + untagged + unusable
  const kept = [
    ...(untagged > 0 ? [`${untagged} without a tag`] : []),
    ...(unusable > 0
      ? [`${unusable} with no usable tag (${namedTags(unusableTags)})`]
      : []),
  ]
  const head = `Grouped ${grouped} of ${counted(total, 'operation')} by tag into ${counted(groups, 'resource')}`
  if (kept.length === 0) return `${head}.`
  const possessive = untagged + unusable === 1 ? 'its' : 'their'
  return `${head}; ${kept.join(' and ')} kept ${possessive} path-based place.`
}

/**
 * Build the note that says how the operations were grouped.
 * @param counts - Outcome of the stamping pass.
 * @returns A non-blocking `info` issue; `details` carries the counts, `fallback` (operations placed by path for either reason) and the unusable tags.
 */
const summaryIssue = (counts: TagGroupingCounts): GenerationIssue => ({
  blocking: false,
  code: tagGroupingSummaryCode,
  message: tagGroupingMessage(counts),
  severity: 'info',
  details: { ...counts, fallback: counts.untagged + counts.unusable },
  sourceLocation: { kind: 'config' },
})

/**
 * Stamp the tag group on every operation whose first tag gives one.
 * @param operations - All operations; a grouped one is mutated.
 * @returns How many were grouped, into how many groups, and how many kept their path-based place for lack of a tag or of a usable one.
 */
const stampTagGroups = (
  operations: readonly Operation[],
): TagGroupingCounts => {
  const groups = new Set<string>()
  const unusableTags = new Set<string>()
  let unusable = 0
  for (const operation of operations) {
    const group = tagGroupName(operation.ownerTag)
    if (group !== undefined) {
      operation.sdkGroupName = group
      groups.add(group)
    } else if (operation.ownerTag !== undefined) {
      unusable += 1
      unusableTags.add(operation.ownerTag)
    }
  }
  const grouped = operations.filter(
    (operation) => operation.sdkGroupName !== undefined,
  ).length
  return {
    grouped,
    groups: groups.size,
    untagged: operations.length - grouped - unusable,
    unusable,
    unusableTags: [...unusableTags],
  }
}

/**
 * Arrange the operations the way the `grouping` option asks.
 * @param services - Services after per-service post-processing; their operations are mutated when stamped or renamed.
 * @param grouping - The resolved option.
 * @returns One warning per method renamed inside a class shared by two services, in document order; in `tag` mode followed by one `SDK_GROUPED_BY_TAG` note.
 */
export const applySdkGrouping = (
  services: readonly Service[],
  grouping: SdkGrouping,
): GenerationIssue[] => {
  // Services list operations tag by tag; the note and the renames follow the document.
  const operations = services
    .flatMap((service) => service.operations)
    .sort(
      (left, right) =>
        (left.documentIndex ?? Infinity) - (right.documentIndex ?? Infinity),
    )
  const counts = grouping === 'tag' ? stampTagGroups(operations) : undefined
  return [
    ...disambiguateSharedResources(operations),
    ...(counts === undefined ? [] : [summaryIssue(counts)]),
  ]
}
