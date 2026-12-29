/**
 * Walks an example value beside its schema and repairs whatever the SDK's own
 * input validator would reject, so the `@example` of a generated method, the
 * README and the docs pages show a call that runs. `exampleInput.ts` calls
 * `conformExample` once per operation input, with the value the contract
 * documents or the sampler produced.
 *
 * Local `$ref` pointers and `allOf` members are followed. A value of the wrong
 * JSON type is converted or resampled by `exampleTypes.ts`; strings and
 * numbers go through `exampleScalars.ts`; arrays are fitted to their item
 * bounds by `exampleItems.ts`; objects get their missing required properties.
 * For `oneOf` and `anyOf` the value is repaired against the one member
 * `exampleBranches.ts` chooses for it: the member a discriminator names, else
 * the first member the value fits, else the first member of its JSON type.
 * The sampler stops at a fixed depth and leaves `undefined` there; such
 * properties and items count as missing, so required ones are sampled again.
 *
 * A contract is untrusted input, so the walk is bounded by `exampleLimits.ts`:
 * it does not enter a schema that is already being conformed further up (a
 * recursive `$ref` or `allOf`), stops at `maxExampleDepth`, and visits at most
 * `maxExampleNodes` schemas per example; past a bound the value is returned as
 * it is. Pure and synchronous apart from that node counter.
 */
import type { ExampleContext, WalkState } from './exampleConformance.types'
import { chooseBranch, withoutOtherBranches } from './exampleBranches'
import { fitItems, seedItems } from './exampleItems'
import { maxExampleDepth, maxExampleNodes } from './exampleLimits'
import { conformNumber, conformString } from './exampleScalars'
import { coerceType, declaredTypes } from './exampleTypes'
import { asNode, resolveNode } from './operationContract'
import type { ContractNode, ContractValue } from './operationContract.types'

/**
 * Tell whether the walk must leave a schema alone.
 * @param state - Position of the walk.
 * @param schema - Resolved schema about to be entered.
 * @returns True past `maxExampleDepth`, when the schema is already being conformed further up (a recursive `$ref` or `allOf`), or when the node budget is used up.
 */
const isSpent = (state: WalkState, schema: ContractNode): boolean =>
  state.depth > maxExampleDepth ||
  state.path.has(schema) ||
  state.budget.remaining <= 0

/**
 * Step into a schema.
 * @param state - Position of the walk.
 * @param schema - Resolved schema being entered.
 * @returns The position one level down, with the schema on its path; one node is taken from the shared budget.
 */
const enter = (state: WalkState, schema: ContractNode): WalkState => {
  state.budget.remaining -= 1
  return {
    depth: state.depth + 1,
    path: new Set([...state.path, schema]),
    budget: state.budget,
  }
}

/**
 * Conform the properties of an object example.
 * @param context - Contract and sampler of the walk.
 * @param schema - Resolved object schema.
 * @param node - Example object.
 * @param state - Position of the walk inside the object schema.
 * @returns The object with each declared property conformed and every missing required property sampled; undeclared keys are kept.
 */
const conformProperties = (
  context: ExampleContext,
  schema: ContractNode,
  node: ContractNode,
  state: WalkState,
): ContractNode => {
  const properties = asNode(schema.properties) ?? {}
  const required = Array.isArray(schema.required) ? schema.required : []
  const missing = required.flatMap((name) => {
    const property = resolveNode(context.document, properties[String(name)])
    // The sampler leaves a key with an `undefined` value where it stopped at
    // its depth limit; such a property is as missing as an absent key.
    if (typeof name !== 'string' || node[name] !== undefined || !property)
      return []
    const sampled = context.resample(property)
    return sampled === undefined ? [] : [[name, sampled] as const]
  })
  return Object.fromEntries(
    [...Object.entries(node), ...missing].flatMap(([key, value]) => {
      if (value === undefined) return []
      const conformed = Object.hasOwn(properties, key)
        ? walk(context, properties[key], value, state)
        : value
      return conformed === undefined ? [] : [[key, conformed]]
    }),
  )
}

/**
 * Conform a value to the union member it follows.
 * @param context - Contract and sampler of the walk.
 * @param schema - Resolved schema that may hold `oneOf` or `anyOf`.
 * @param value - Example value at this position.
 * @param state - Position of the walk inside the schema; its budget is charged for every union member looked at.
 * @returns The value as it is when the schema is not a union; otherwise the value conformed to the chosen member, without the properties that would make a second `oneOf` member match. `undefined` when the member admits no value.
 */
const conformBranch = (
  context: ExampleContext,
  schema: ContractNode,
  value: ContractValue,
  state: WalkState,
): ContractValue | undefined => {
  const branch = chooseBranch(context, schema, value, state.budget)
  if (!branch) return value
  const conformed = walk(context, branch.member, value, state)
  return conformed === undefined
    ? undefined
    : withoutOtherBranches(context, branch, conformed, state.budget)
}

/**
 * Conform a value to a schema at one position of the walk.
 * @param context - Contract and sampler of the walk.
 * @param schemaValue - The schema as written, possibly a `$ref`; a missing schema accepts anything.
 * @param value - Example value at this position.
 * @param state - Position of the walk.
 * @returns The repaired value, the value as it is when the walk is spent, or `undefined` when no value of the declared type could be produced.
 */
function walk(
  context: ExampleContext,
  schemaValue: ContractValue | undefined,
  value: ContractValue,
  state: WalkState,
): ContractValue | undefined {
  const schema = resolveNode(context.document, schemaValue)
  if (!schema || isSpent(state, schema)) return value
  const inner = enter(state, schema)
  const members = Array.isArray(schema.allOf) ? schema.allOf : []
  const composed = members.reduce<ContractValue | undefined>(
    (current, member) =>
      current === undefined ? undefined : walk(context, member, current, inner),
    value,
  )
  const branched =
    composed === undefined
      ? undefined
      : conformBranch(context, schema, composed, inner)
  const typed =
    branched === undefined ? undefined : coerceType(context, schema, branched)
  const isInteger = declaredTypes(schema).includes('integer')
  if (typeof typed === 'string') return conformString(schema, typed)
  if (typeof typed === 'number') return conformNumber(schema, typed, isInteger)
  const conformItem = (item: ContractValue): ContractValue | undefined =>
    walk(context, schema.items, item, inner)
  if (Array.isArray(typed)) {
    // Wrapped, so an item that is itself an array is kept as one item. An
    // `undefined` item is where the sampler stopped; it is dropped.
    const items = typed.flatMap((item) => {
      const conformed = item === undefined ? undefined : conformItem(item)
      return conformed === undefined ? [] : [conformed]
    })
    const sampleItem = (): ContractValue | undefined => {
      const itemSchema = resolveNode(context.document, schema.items)
      const sampled = itemSchema ? context.resample(itemSchema) : undefined
      return sampled === undefined ? undefined : conformItem(sampled)
    }
    return fitItems(schema, seedItems(schema, items, sampleItem), conformItem)
  }
  const node = asNode(typed)
  return node ? conformProperties(context, schema, node, inner) : typed
}

/**
 * Make an example value satisfy its schema.
 * @param context - Contract and sampler of the walk.
 * @param schemaValue - The schema as written, possibly a `$ref`; a missing schema accepts anything.
 * @param value - Documented or sampled example value.
 * @returns The repaired value. `undefined` means no value of the declared type could be produced, and the caller drops the property or item.
 */
export const conformExample = (
  context: ExampleContext,
  schemaValue: ContractValue | undefined,
  value: ContractValue,
): ContractValue | undefined =>
  walk(context, schemaValue, value, {
    depth: 0,
    path: new Set(),
    budget: { remaining: maxExampleNodes },
  })
