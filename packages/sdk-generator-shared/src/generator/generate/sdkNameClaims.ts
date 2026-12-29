/**
 * The two claims `sdkResourcePaths.ts` makes for every namespace and
 * resource, so that siblings never share a generated name.
 *
 * `claimPropertyNames` hands out the property names (`sdk.items.headers1`).
 * `claimIdentityNames` then checks everything else that is derived from a
 * name: the class (`Headers1Resource`), the file segment (`headers1`) and the
 * schema registry (`headers1Schemas`). Two different names can reduce to the
 * same ones (`headers1` and `headers-1`); the later sibling is then renamed to
 * its chosen property, which is unique, and every reader derives its class,
 * registry and files from that name instead. A sibling whose derived names
 * are free keeps its own name, so output without such a collision does not
 * change. Pure functions.
 */
import { toIdentifier, toPascalIdentifier, toSdkFileSegment } from './oopUtils'
import type { SdkNameKind } from './sdkResourcePaths.types'

/** Fallback identifiers of each kind, as the emitter passes them: camel case, then Pascal case. */
const fallbacks = {
  namespace: ['api', 'Api'],
  resource: ['default', 'Default'],
} as const

/**
 * Hand out one unique property name per candidate.
 * @param originals - Wanted names, in first-seen order; repeats are allowed.
 * @param taken - Names the holding class already declares.
 * @returns One name per candidate, in the same order: its own name when free, otherwise that name with the lowest free numeric suffix.
 */
export const claimPropertyNames = (
  originals: readonly string[],
  taken: ReadonlySet<string>,
): string[] => {
  const claimed = new Set<string>()
  const isFree = (name: string) => !taken.has(name) && !claimed.has(name)
  const chosen = originals.map((name) => {
    if (!isFree(name)) return undefined
    claimed.add(name)
    return name
  })
  return chosen.map((name, index) => {
    if (name !== undefined) return name
    let suffix = 1
    while (!isFree(`${originals[index]}${suffix}`)) suffix += 1
    claimed.add(`${originals[index]}${suffix}`)
    return `${originals[index]}${suffix}`
  })
}

/**
 * List everything the emitter derives from a name.
 * @param name - Namespace or resource name.
 * @param kind - Which rules apply.
 * @returns The class name stem, file segment and schema registry identifier, each tagged with what it is so that a class never matches a file.
 */
const derivedNames = (name: string, kind: SdkNameKind): string[] => {
  const [camel, pascal] = fallbacks[kind]
  const segment = toSdkFileSegment(name, camel)
  return [
    `class:${toPascalIdentifier(name, pascal)}`,
    `file:${segment}`,
    `registry:${toIdentifier(segment, 'resource')}`,
  ]
}

/**
 * Decide which siblings must be renamed so that their derived names differ.
 * @param names - Sibling names as the operations give them, in claim order.
 * @param properties - The property already chosen for each sibling, index for index; unique among them.
 * @param kind - Whether they are namespaces or the resources of one namespace.
 * @param pinnedFirst - Name the first sibling must take whatever its own name is: the direct resource of a renamed namespace follows it. Omit when the first sibling is free to keep its own.
 * @returns One entry per sibling, in the same order: `undefined` when it keeps its own name, otherwise the name to derive from. That is its property, with the lowest numeric suffix from 2 that is still free when even the property's derived names are taken.
 */
export const claimIdentityNames = (
  names: readonly string[],
  properties: readonly string[],
  kind: SdkNameKind,
  pinnedFirst?: string,
): (string | undefined)[] => {
  const used = new Set<string>()
  const isFree = (name: string) =>
    derivedNames(name, kind).every((derived) => !used.has(derived))
  return names.map((name, index) => {
    const pinned = index === 0 ? pinnedFirst : undefined
    // Invariant: the caller passes one property per name.
    const property = properties[index]!
    let chosen = pinned ?? (isFree(name) ? name : property)
    for (let suffix = 2; pinned === undefined && !isFree(chosen); suffix += 1)
      chosen = `${property}${suffix}`
    derivedNames(chosen, kind).forEach((derived) => used.add(derived))
    return chosen === name ? undefined : chosen
  })
}
