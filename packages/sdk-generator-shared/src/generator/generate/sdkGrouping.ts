/**
 * The `grouping` option of the SDK generator: its accepted values, its
 * default, and the one rule that turns an operation's owning tag into the
 * name of its group in `tag` mode.
 *
 * The parser stamps the result of `tagGroupName` on every operation whose
 * first tag gives a name (`Operation.sdkGroupName`, set by `tagGrouping.ts`
 * in the core package).
 * `getOperationNamespaceName` and `getOperationResourceName` in `oopUtils.ts`
 * return that stamp for both the namespace and the resource, which makes the
 * tag a namespace with a direct resource and nothing below it. Every reader
 * of those two functions (the emitter, the file layout, the README and docs
 * examples, the MCP project's embedded SDK) therefore follows without knowing
 * the option. The docs preview, which works from raw operations, calls
 * `tagGroupName` itself. Pure data and one pure function.
 */
import { toIdentifier } from './oopUtils'
import { untaggedServiceName } from './sdkGrouping.constants'
import type { SdkGrouping } from './sdkGrouping.types'

export type { SdkGrouping } from './sdkGrouping.types'
export {
  methodRenameCode,
  tagGroupingSummaryCode,
  untaggedServiceName,
} from './sdkGrouping.constants'

/** Values the `grouping` option accepts, default first. */
export const sdkGroupingModes = [
  'path',
  'tag',
] as const satisfies readonly SdkGrouping[]

/** Grouping used when the option is not set; it keeps the output of earlier releases. */
export const defaultSdkGrouping: SdkGrouping = 'path'

/** Placeholder `toIdentifier` falls back to; a group named only by it says nothing about the tag. */
const placeholder = 'api'

/**
 * Reduce a tag to the ASCII words an identifier can be built from.
 * @param tag - Tag as the document spells it.
 * @returns The tag with accents removed (`Ünïcode` becomes `Unicode`), every run of other characters as one space, and no leading digits; empty when the tag has no ASCII letter or digit after a letter to offer.
 */
const tagWords = (tag: string): string =>
  tag
    .normalize('NFKD')
    // Decomposed accents are dropped, so `é` stays `e` instead of splitting the word.
    .replace(/\p{M}+/gu, '')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .replace(/^[0-9 ]+/, '')
    .trim()

/**
 * Name the group of an operation in `tag` mode.
 * @param tag - The operation's first tag as the document spells it (`chat`, `admin.apps`, `User Groups`); `undefined` for an untagged operation.
 * @returns The tag as a camel-case identifier (`chat`, `adminApps`, `userGroups`), so that tags differing only in case, accents or punctuation share one group. `undefined` when the operation has no tag or the tag gives no name of its own: it is empty, is `default` in any case (the parser's name for untagged operations), or has no ASCII letter after transliteration (digits, emoji, `日本語`). Such an operation keeps its path-based place.
 */
export const tagGroupName = (tag: string | undefined): string | undefined => {
  const words = tagWords(tag ?? '')
  if (!words || words.toLowerCase() === untaggedServiceName.toLowerCase())
    return undefined
  return toIdentifier(words, placeholder)
}
