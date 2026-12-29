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
 * `oneOf` and `anyOf` are left as they are, because the example does not say
 * which member it follows.
 *
 * A contract is untrusted input, so the walk is bounded by `exampleLimits.ts`:
 * it does not enter a schema that is already being conformed further up (a
 * recursive `$ref` or `allOf`), stops at `maxExampleDepth`, and visits at most
 * `maxExampleNodes` schemas per example; past a bound the value is returned as
 * it is. Pure and synchronous apart from that node counter.
 */
import type { ExampleContext, WalkState } from './exampleConformance.types'
import { fitItems } from './exampleItems'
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
    if (typeof name !== 'string' || name in node || !property) return []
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
  const typed =
    composed === undefined ? undefined : coerceType(context, schema, composed)
  const isInteger = declaredTypes(schema).includes('integer')
  if (typeof typed === 'string') return conformString(schema, typed)
  if (typeof typed === 'number') return conformNumber(schema, typed, isInteger)
  const conformItem = (item: ContractValue): ContractValue | undefined =>
    walk(context, schema.items, item, inner)
  if (Array.isArray(typed)) {
    // Wrapped, so an item that is itself an array is kept as one item.
    const items = typed.flatMap((item) => {
      const conformed = conformItem(item)
      return conformed === undefined ? [] : [conformed]
    })
    return fitItems(schema, items, conformItem)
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
