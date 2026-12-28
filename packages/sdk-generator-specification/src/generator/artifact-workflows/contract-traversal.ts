/**
 * Walks an OpenAPI document the way the canonicalization workflow reads it:
 * keyword-bearing objects are visited, named maps (`properties`, `paths`,
 * `schemas`, ...) are stepped through without being treated as keywords, and
 * example, default, enum, const and `x-` payloads are skipped as inert data.
 * Reference checks and the document repairs share this walk, so a property that
 * happens to be called `$ref` or `items` is never mistaken for a keyword.
 * The walk is synchronous, recursive and bounded by the nesting limit that
 * `assertSafeDocument` enforces before any caller reaches it.
 */
import {
  isRecord,
  pointerToken,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ContractValue,
  ContractVisitor,
  TraversalMode,
} from './specification.types'

/** Keywords whose value is an inert payload rather than contract structure. */
const dataKeys = new Set(['example', 'default', 'enum', 'const'])

/** Keywords whose value is a map from author-chosen names to contract objects. */
const mapKeys = new Set([
  'properties',
  'patternProperties',
  '$defs',
  'definitions',
  'schemas',
  'paths',
  'webhooks',
  'responses',
  'headers',
  'securitySchemes',
  'content',
  'links',
  'callbacks',
])

/**
 * Decide how a child is interpreted from its parent's interpretation and key.
 * @param mode - Interpretation of the parent node.
 * @param key - Member name, or array index, of the child inside the parent.
 * @param child - Child value; only its array-ness matters, for `examples`.
 * @returns The interpretation to walk the child with.
 */
export const childMode = (
  mode: TraversalMode,
  key: string,
  child: ContractValue,
): TraversalMode => {
  if (mode === 'map') return 'contract'
  if (mode === 'examples') return 'example'
  if (dataKeys.has(key) || key.startsWith('x-')) return 'data'
  if (mode === 'example' && key === 'value') return 'data'
  // JSON Schema `examples` is an array of payloads; OpenAPI `examples` is a map.
  if (key === 'examples') return Array.isArray(child) ? 'data' : 'examples'
  return mapKeys.has(key) ? 'map' : 'contract'
}

/**
 * Visit every keyword-bearing object of a contract in document order.
 * @param document - Root contract object.
 * @param visitor - Called with each contract or Example object and its JSON
 * Pointer before its children are walked, so mutations it makes are followed.
 * @returns Nothing; the visitor's side effects and thrown failures are the result.
 */
export const visitContractObjects = (
  document: ContractValue,
  visitor: ContractVisitor,
): void => {
  /**
   * Walk one value under the interpretation chosen by its parent.
   * @param value - Value to walk; scalars and inert data end the descent.
   * @param pointer - JSON Pointer of `value` from the document root.
   * @param mode - Interpretation chosen by `childMode` for this value.
   * @returns Nothing.
   */
  const walk = (
    value: ContractValue,
    pointer: string,
    mode: TraversalMode,
  ): void => {
    if (!value || typeof value !== 'object' || mode === 'data') return
    if (mode !== 'map' && mode !== 'examples' && isRecord(value))
      visitor(value, pointer)
    for (const [key, child] of Object.entries(value))
      walk(
        child,
        `${pointer}/${pointerToken(key)}`,
        childMode(mode, key, child),
      )
  }
  walk(document, '', 'contract')
}
