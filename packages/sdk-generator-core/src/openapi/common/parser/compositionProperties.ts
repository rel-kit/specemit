/**
 * Builds the property list a composed schema (`allOf`, `anyOf`, `oneOf`)
 * declares beside its members. Two sources feed it: properties the schema
 * declares itself, and properties of its members that the schema's `required`
 * list makes mandatory. The v2 and v3 `getModelComposition` parsers emit the
 * result as one object type, so a name may appear only once; a repeated name
 * is rejected by the compiler ("Subsequent property declarations must have
 * the same type"). DigitalOcean's `provider_credential_create` requires
 * `kind`, declares it, and narrows it to a different literal in every `oneOf`
 * branch, which used to yield four `kind` declarations.
 */
import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'

/**
 * Names that occur more than once in a property list.
 * @param properties - Properties collected from the members of a composition.
 * @returns The names declared by two or more entries.
 */
const repeatedNames = (properties: readonly Model[]): ReadonlySet<string> => {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const property of properties) {
    const names = seen.has(property.name) ? repeated : seen
    names.add(property.name)
  }
  return repeated
}

/**
 * Merge member-derived required properties with the schema's own properties.
 * @param options - `export` is the composition keyword of the schema; `required` holds member properties made mandatory by the schema's `required` list, in member order; `declared` holds the schema's own properties.
 * @returns `required` followed by `declared`, with one entry per name. A declared property replaces a member property of the same name. Among members, `all-of` keeps the first declaration, because every member applies at once; `any-of` and `one-of` drop a name that several members declare, because each branch may type it differently and the branch already carries its own declaration.
 */
export const mergeCompositionProperties = ({
  declared,
  export: compositionExport,
  required,
}: {
  /** Properties the composed schema declares in its own `properties`. */
  declared: readonly Model[]

  /** Composition keyword the members are combined with. */
  export: Model['export']

  /** Member properties named by the composed schema's `required` list. */
  required: readonly Model[]
}): Model[] => {
  const declaredNames = new Set(declared.map((property) => property.name))
  const repeated = repeatedNames(required)
  const kept = new Set<string>()
  const fromMembers = required.filter((property) => {
    if (declaredNames.has(property.name) || kept.has(property.name)) {
      return false
    }
    if (compositionExport !== 'all-of' && repeated.has(property.name)) {
      return false
    }
    kept.add(property.name)
    return true
  })
  return [...fromMembers, ...declared]
}
