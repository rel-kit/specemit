/**
 * Finds every component model a set of models depends on, directly or through
 * other models. `collectSharedTypeImports` in `types.ts` uses it to decide
 * which types a resource file must declare or import. A model records its
 * dependencies in two ways: `$refs` holds reference pointers, `imports` holds
 * type names. A dictionary (`additionalProperties: { $ref }`) records only the
 * name, so following pointers alone stops at the dictionary's value type and
 * leaves the types that value uses undeclared (Kubernetes `CounterSet`). This
 * module follows both until no new model turns up.
 */
import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'

/**
 * Index models by a key, keeping the first model for a repeated key.
 * @param models - Component models of the client, in parser order.
 * @param keys - Returns the keys a model answers to.
 * @returns Lookup from key to the first model that has it.
 */
const indexModels = (
  models: ReadonlyArray<Model>,
  keys: (model: Model) => ReadonlyArray<string | undefined>,
): ReadonlyMap<string, Model> => {
  const index = new Map<string, Model>()
  for (const model of models)
    for (const key of keys(model))
      if (key !== undefined && !index.has(key)) index.set(key, model)
  return index
}

/**
 * Visit each component model reachable from the collected pointers and names.
 * @param models - Component models of the client.
 * @param refs - Reference pointers collected so far; `visit` may add to it.
 * @param names - Type names collected so far; `visit` may add to it.
 * @param visit - Called once per reachable model; it is expected to add the
 * model's own pointers and names to `refs` and `names`.
 * @returns The visited models, in the order they were reached.
 */
export const visitReferencedModels = (
  models: ReadonlyArray<Model>,
  refs: ReadonlySet<string>,
  names: ReadonlySet<string>,
  visit: (model: Model) => void,
): ReadonlySet<Model> => {
  const byRef = indexModels(models, (model) => [model.meta?.$ref])
  const byName = indexModels(models, (model) => [model.name, model.meta?.name])
  const visited = new Set<Model>()
  let known = -1
  // `visit` grows both sets; stop once a full pass adds nothing.
  while (known !== refs.size + names.size) {
    known = refs.size + names.size
    const reached = [
      ...[...refs].map((ref) => byRef.get(ref)),
      ...[...names].map((name) => byName.get(name)),
    ]
    for (const model of reached) {
      if (!model || visited.has(model)) continue
      visited.add(model)
      visit(model)
    }
  }
  return visited
}
