/**
 * Chooses which member of a `oneOf` or `anyOf` an example value follows, so
 * `exampleConformance.ts` can repair the value against that member instead of
 * leaving a union untouched (issue 60). The choice is made by looking at the
 * value, never by running a validator:
 *
 * 1. the member a `discriminator` names for the value's tag: the target of
 *    its `mapping` entry, written as a pointer or as a bare schema name; with
 *    no entry, the member whose schema name is the tag; else the member whose
 *    own `const` or `enum` fixes the discriminator property to the tag;
 * 2. else the first member the value already fits (`exampleBranchFit.ts`);
 * 3. else the first member that declares the value's JSON type;
 * 4. else the first member.
 *
 * The documented `example` of a schema is the value the walk starts from, so
 * rule 2 is also what makes a union follow its own example. For a `oneOf`
 * chosen by rule 1 or 2, `withoutOtherBranches` removes the properties that
 * make a second member match as well, since exactly one may; it never removes
 * the discriminator property or a property the chosen member fixes to a
 * value, and it removes nothing after rule 3 or 4, where the author's values
 * are worth more than a guess.
 *
 * Every member looked at is charged to the walk's node budget, which
 * `chooseBranch` and `withoutOtherBranches` receive, and only the first
 * `maxUnionMembers` members of a union are looked at. Pure apart from that
 * counter.
 */
import type { ExampleBudget, ExampleContext } from './exampleConformance.types'
import {
  fitsBranch,
  fixedProperties,
  isAllowedValue,
  requiredOf,
  unionMembers,
} from './exampleBranchFit'
import type { UnionBranch } from './exampleBranches.types'
import { hasDeclaredType } from './exampleTypes'
import { asNode, resolveNode } from './operationContract'
import type { ContractNode, ContractValue } from './operationContract.types'

/**
 * Read the schema name a reference or a mapping value points at.
 * @param reference - A `$ref`, a mapping pointer or a bare schema name.
 * @returns The text after the last `/`, percent-decoded; `undefined` for anything but a string.
 */
const schemaName = (
  reference: ContractValue | undefined,
): string | undefined => {
  if (typeof reference !== 'string') return undefined
  const name = reference.slice(reference.lastIndexOf('/') + 1)
  try {
    return decodeURIComponent(name)
  } catch {
    // A malformed escape is not a name we can compare; use it as written.
    return name
  }
}

/**
 * Read the discriminator property of a union.
 * @param schema - Resolved union schema.
 * @returns The `propertyName` of its `discriminator`, or `undefined` without one.
 */
const tagPropertyOf = (schema: ContractNode): string | undefined => {
  const property = asNode(schema.discriminator)?.propertyName
  return typeof property === 'string' ? property : undefined
}

/**
 * Find the member a discriminator names for a value.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param schema - Resolved union schema.
 * @param members - Its union members.
 * @param value - Example value at the union's position.
 * @returns The index of the member by rule 1 of the module overview; `-1` without a discriminator, a string tag or a match.
 */
const discriminatedIndex = (
  context: ExampleContext,
  schema: ContractNode,
  members: readonly ContractValue[],
  value: ContractValue,
): number => {
  const property = tagPropertyOf(schema)
  const tag = property === undefined ? undefined : asNode(value)?.[property]
  if (property === undefined || typeof tag !== 'string') return -1
  const mapping = asNode(asNode(schema.discriminator)?.mapping)
  const target = schemaName(mapping?.[tag]) ?? tag
  const byName = members.findIndex(
    (member) => schemaName(asNode(member)?.$ref) === target,
  )
  if (byName >= 0) return byName
  return members.findIndex((member) => {
    const fixed = resolveNode(
      context.document,
      asNode(resolveNode(context.document, member)?.properties)?.[property],
    )
    const isFixed = fixed?.const !== undefined || Array.isArray(fixed?.enum)
    return fixed !== undefined && isFixed && isAllowedValue(fixed, tag)
  })
}

/**
 * Choose the union member an example value is repaired against.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param schema - Resolved schema that may hold `oneOf` or `anyOf`.
 * @param value - Example value at the union's position.
 * @param budget - Node budget of the walk; charged for every member looked at.
 * @returns The chosen member with the other members, by the order in the module overview; `undefined` when the schema is not a union.
 */
export const chooseBranch = (
  context: ExampleContext,
  schema: ContractNode,
  value: ContractValue,
  budget: ExampleBudget,
): UnionBranch | undefined => {
  const members = unionMembers(schema)
  if (members.length === 0) return undefined
  budget.remaining -= members.length
  const typed = (member: ContractValue): boolean => {
    const resolved = resolveNode(context.document, member)
    return resolved !== undefined && hasDeclaredType(resolved, value)
  }
  const named = discriminatedIndex(context, schema, members, value)
  const fitting =
    named >= 0
      ? named
      : members.findIndex((member) =>
          fitsBranch(context, member, value, budget),
        )
  const index = [fitting, members.findIndex(typed), 0].find(
    (candidate) => candidate >= 0,
  )
  return {
    // Invariant: the list ends in 0, so `find` always returns an index.
    member: members[index!],
    others: members.filter((_member, position) => position !== index),
    isExclusive: Array.isArray(schema.oneOf) && schema.oneOf.length > 0,
    isClear: fitting >= 0,
    tagProperty: tagPropertyOf(schema),
  }
}

/**
 * Remove the properties that make a `oneOf` value match a second member.
 * @param context - Contract of the walk, for `$ref` lookups.
 * @param branch - Result of `chooseBranch`.
 * @param value - Example value already conformed to the chosen member.
 * @param budget - Node budget of the walk; charged for every other member checked.
 * @returns The value itself for `anyOf`, for a non-object, for a member chosen without a clear match and when no other member fits. Otherwise a copy without the properties another fitting member requires and the chosen member does not, which is what tells such members apart (`{ required: [a] }` beside `{ required: [b] }`). The discriminator property and every property the chosen member fixes with `const` or `enum` always stay.
 */
export const withoutOtherBranches = (
  context: ExampleContext,
  branch: UnionBranch,
  value: ContractValue,
  budget: ExampleBudget,
): ContractValue => {
  const node = asNode(value)
  if (!branch.isExclusive || !branch.isClear || !node) return value
  const kept = new Set([
    ...requiredOf(context, branch.member),
    ...fixedProperties(context, branch.member),
    ...(branch.tagProperty === undefined ? [] : [branch.tagProperty]),
  ])
  const dropped = new Set(
    branch.others
      .filter((other) => fitsBranch(context, other, value, budget))
      .flatMap((other) => requiredOf(context, other))
      .filter((name) => !kept.has(name)),
  )
  if (dropped.size === 0) return value
  return Object.fromEntries(
    Object.entries(node).filter(([key]) => !dropped.has(key)),
  )
}
