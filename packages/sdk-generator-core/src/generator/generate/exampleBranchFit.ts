/**
 * Tells whether an example value already fits a member of a `oneOf` or
 * `anyOf`, for `exampleBranches.ts`. The check looks at the value and never
 * runs a validator. A member fits when it declares the value's JSON type (or
 * none), allows the value by `const` and `enum`, every `allOf` part of it
 * fits, one member of a union nested in it fits, and, for an object, every
 * required property is present and every declared property holds a value of
 * its declared type that its `const` or `enum` allows.
 *
 * A contract is untrusted input. Every member looked at, at every level,
 * takes one node from the walk's budget, and a spent budget means "does not
 * fit"; at most `maxUnionMembers` members of one union are looked at; and
 * `allOf` parts and nested unions are followed `maxFitNesting` levels deep.
 * Three unions of two hundred members nested in each other therefore cost at
 * most the budget, not eight million checks. `requiredOf` and
 * `fixedProperties` read what tells one member from another. Pure apart from
 * that counter.
 */
import type { ExampleBudget, ExampleContext } from './exampleConformance.types'
import { maxFitNesting, maxUnionMembers } from './exampleLimits'
import { hasDeclaredType } from './exampleTypes'
import { asNode, resolveNode } from './operationContract'
import type { ContractNode, ContractValue } from './operationContract.types'

/**
 * List the members of a schema's union keyword that the walk looks at.
 * @param schema - Resolved schema.
 * @returns The first `maxUnionMembers` members of `oneOf` when there are any, else of `anyOf`, as written; empty when the schema is not a union.
 */
export const unionMembers = (schema: ContractNode): ContractValue[] => {
  const oneOf = Array.isArray(schema.oneOf) ? schema.oneOf : []
  const anyOf = Array.isArray(schema.anyOf) ? schema.anyOf : []
  return (oneOf.length > 0 ? oneOf : anyOf).slice(0, maxUnionMembers)
}

/**
 * Tell whether a value is one a `const` or `enum` keyword allows.
 * @param schema - Resolved schema of a property or scalar.
 * @param value - Example value at that position.
 * @returns False when the schema has a `const` other than the value or an `enum` without it; true otherwise.
 */
export const isAllowedValue = (
  schema: ContractNode,
  value: ContractValue,
): boolean => {
  if (schema.const !== undefined && schema.const !== value) return false
  return !Array.isArray(schema.enum) || schema.enum.includes(value)
}

/**
 * Tell whether an object value has what an object schema asks of it.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param schema - Resolved member schema.
 * @param value - Example value; anything but an object passes.
 * @returns True when every required property is present and every declared property that is present has its declared JSON type and an allowed value.
 */
const fitsProperties = (
  context: ExampleContext,
  schema: ContractNode,
  value: ContractValue,
): boolean => {
  const node = asNode(value)
  if (!node) return true
  const required = Array.isArray(schema.required) ? schema.required : []
  if (required.some((name) => node[String(name)] === undefined)) return false
  const properties = asNode(schema.properties) ?? {}
  return Object.entries(node).every(([key, item]) => {
    const property = resolveNode(context.document, properties[key])
    if (!property || item === undefined) return true
    return hasDeclaredType(property, item) && isAllowedValue(property, item)
  })
}

/**
 * Tell whether an example value already fits one member of a union.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param member - Union member as written.
 * @param value - Example value at the union's position.
 * @param budget - Node budget of the walk; one node is taken per member looked at, here and in every nested check.
 * @param nesting - `allOf` and union levels already entered for this check.
 * @returns True when the member fits as the module overview describes; false for an unresolvable member and once the budget is spent.
 */
export const fitsBranch = (
  context: ExampleContext,
  member: ContractValue | undefined,
  value: ContractValue,
  budget: ExampleBudget,
  nesting = 0,
): boolean => {
  if (budget.remaining <= 0) return false
  budget.remaining -= 1
  const schema = resolveNode(context.document, member)
  if (!schema) return false
  if (!hasDeclaredType(schema, value) || !isAllowedValue(schema, value))
    return false
  if (nesting < maxFitNesting) {
    const fits = (part: ContractValue): boolean =>
      fitsBranch(context, part, value, budget, nesting + 1)
    const parts = Array.isArray(schema.allOf) ? schema.allOf : []
    const inner = unionMembers(schema)
    if (!parts.slice(0, maxUnionMembers).every(fits)) return false
    if (inner.length > 0 && !inner.some(fits)) return false
  }
  return fitsProperties(context, schema, value)
}

/**
 * List the object schemas a member is made of.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param member - Union member as written.
 * @returns The resolved member and its resolved `allOf` parts, one level down.
 */
const partsOf = (
  context: ExampleContext,
  member: ContractValue | undefined,
): ContractNode[] => {
  const schema = resolveNode(context.document, member)
  const parts = Array.isArray(schema?.allOf) ? schema.allOf : []
  return [schema, ...parts.slice(0, maxUnionMembers)].flatMap((part) => {
    const resolved = resolveNode(context.document, part)
    return resolved ? [resolved] : []
  })
}

/**
 * List the properties a member requires.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param member - Union member as written.
 * @returns Its own `required` names and those of its `allOf` parts.
 */
export const requiredOf = (
  context: ExampleContext,
  member: ContractValue | undefined,
): string[] =>
  partsOf(context, member)
    .flatMap((part) => (Array.isArray(part.required) ? part.required : []))
    .map(String)

/**
 * List the properties a member fixes to a value.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param member - Union member as written.
 * @returns Names of the properties that it or its `allOf` parts declare with a `const` or an `enum`, which is how a member is tagged without a `discriminator`.
 */
export const fixedProperties = (
  context: ExampleContext,
  member: ContractValue | undefined,
): string[] =>
  partsOf(context, member).flatMap((part) =>
    Object.entries(asNode(part.properties) ?? {}).flatMap(([name, value]) => {
      const property = resolveNode(context.document, value)
      const isFixed =
        property?.const !== undefined || Array.isArray(property?.enum)
      return isFixed ? [name] : []
    }),
  )
