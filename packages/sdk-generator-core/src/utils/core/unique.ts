import type { PublicNameCollision, PublicNameResolution } from './unique.types'
export type { PublicNameCollision, PublicNameResolution } from './unique.types'

/**
 * Keep the first indexOf occurrence when used as an array filter predicate.
 * @typeParam T - Element compared using indexOf equality semantics.
 * @param value - Current element examined by Array.filter.
 * @param index - Zero-based position in the current ordered collection.
 * @param arr - Original array used to locate the first occurrence.
 * @returns True only when this index is the element's first occurrence; indexOf does not match NaN.
 */
export function unique<T>(value: T, index: number, arr: T[]): boolean {
  return arr.indexOf(value) === index
}

/**
 * Build a case-insensitive collision key from a public identifier.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The trimmed alphanumeric name in en-US lowercase; punctuation is discarded.
 */
export const normalizePublicName = (name: string): string =>
  name
    .trim()
    .replace(/[^a-z0-9]/gi, '')
    .toLocaleLowerCase('en-US')

/**
 * Allocate an ordered suffix for names sharing the same collision key.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @param usedNames - Invocation-owned occurrence counts, incremented by this call.
 * @returns Original and normalized names with the zero-based collision index and suffixed public name.
 */
export const resolvePublicName = (
  name: string,
  usedNames: Map<string, number>,
): PublicNameResolution => {
  const normalizedName = normalizePublicName(name)
  const collisionIndex = usedNames.get(normalizedName) ?? 0
  usedNames.set(normalizedName, collisionIndex + 1)

  return {
    collisionIndex,
    hasCollision: collisionIndex > 0,
    normalizedName,
    originalName: name,
    publicName: collisionIndex > 0 ? `${name}${collisionIndex}` : name,
  }
}

/**
 * Resolve collisions in input order using a fresh occurrence map.
 * @param names - Proposed public names in their declaration order.
 * @returns One resolution per input; the first occurrence retains its name and later occurrences receive numeric suffixes.
 */
export const resolvePublicNameCollisions = (
  names: readonly string[],
): PublicNameResolution[] => {
  const usedNames = new Map<string, number>()

  return names.map((name) => resolvePublicName(name, usedNames))
}

/**
 * Group allocated names whose normalized identifiers collide.
 * @param resolutions - Ordered results of public name allocation.
 * @returns Groups with more than one occurrence, retaining first-seen group order and original names.
 */
export const collectPublicNameCollisions = (
  resolutions: readonly PublicNameResolution[],
): PublicNameCollision[] => {
  const collisions = new Map<string, PublicNameCollision>()

  resolutions.forEach((resolution) => {
    const collision = collisions.get(resolution.normalizedName) ?? {
      count: 0,
      normalizedName: resolution.normalizedName,
      originalNames: [],
    }
    collision.count += 1
    collision.originalNames.push(resolution.originalName)
    collisions.set(resolution.normalizedName, collision)
  })

  return Array.from(collisions.values()).filter(
    (collision) => collision.count > 1,
  )
}
