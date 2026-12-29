/**
 * Builds the index-signature entry of an object that declares properties
 * next to `additionalProperties: { $ref }` (issue 61).
 *
 * `getAdditionalPropertiesModel` used to treat every referenced value schema
 * as a pure dictionary: it rewrote the owning model into
 * `{ [key: string]: Value }` and the caller then appended that model to its
 * own property list, so the declared properties were gone from the
 * TypeScript type and from validators projected from the model (two schemas
 * in the corpus: Cloudflare and Kubernetes). With declared properties the
 * owner now stays an interface and gets this entry instead, the same shape an
 * inline value schema produces.
 *
 * The function is pure apart from the stated mutation of the owner.
 */
import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'

/** Property name the type printer and `modelJsonSchema.ts` read as an index signature. */
const indexSignatureName = '[key: string]'

/**
 * Describe the undeclared keys of an object whose values follow a component.
 * @param owner - Interface model that declares the properties; it records the value model as its `additionalProperties` and the reference in `$refs`, so validators check each undeclared value against the component and its file imports it.
 * @param value - Model of the referenced value schema.
 * @param reference - The `$ref` as the contract writes it.
 * @returns The optional `[key: string]` property to append to the owner's properties.
 */
export const referencedIndexSignature = (
  owner: Model,
  value: Model,
  reference: string,
): Model => {
  const pointer = decodeURIComponent(reference)
  const referenced: Model = {
    ...value,
    $refs: value.$refs.includes(pointer) ? value.$refs : [pointer],
    export: 'reference',
  }
  owner.additionalProperties = referenced
  owner.$refs = [...owner.$refs, pointer]
  return { ...referenced, isRequired: false, name: indexSignatureName }
}
