/**
 * Gives every method of a generated resource class a name of its own, across
 * services. `postprocess.ts` makes operation names unique inside one service
 * (one tag); a class can still receive operations of two services: an
 * untagged `/chat` is placed by its path into the class the tag `chat` owns,
 * and with `grouping: 'tag'` two tags can reduce to one group. Declared
 * twice, a method would not compile, so the later one is renamed and
 * reported with the code the per-service pass uses.
 *
 * Who keeps the name is fixed: operations placed by their tag come before
 * operations placed by their path alone, and inside each of the two, document
 * order decides (`Operation.documentIndex`). Names are claimed in two passes,
 * like `claimPropertyNames`: every operation whose name is free keeps it
 * first, and only then do the others get the lowest free numeric suffix, so
 * an operation really named `list1` is never pushed aside by a renamed
 * `list`. The function mutates the operations it renames, returns the
 * warnings in document order and throws nothing.
 */
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import type { Operation } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import {
  getOperationNamespaceName,
  getOperationResourceName,
  toSdkFileSegment,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import {
  methodRenameCode,
  untaggedServiceName,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'
import { operationPointer } from '../../openapi/common/parser/parseLocation'
import { inheritedResourceOperationNames } from '../../openapi/common/utils/inheritedOperationNames'
import { normalizePublicName } from '../../utils/core/unique'

/**
 * Build the key of the resource class an operation is emitted into.
 * @param operation - Operation, already stamped when it has a tag group.
 * @returns The namespace and resource file segments, the pair `resourceGroups.ts` files operations under.
 */
const resourceKey = (operation: Operation): string =>
  [
    toSdkFileSegment(getOperationNamespaceName(operation), 'api'),
    toSdkFileSegment(getOperationResourceName(operation), 'default'),
  ].join('/')

/**
 * Tell whether an operation's class is named after its tag.
 * @param operation - Operation, stamped in `tag` mode.
 * @returns True for an operation with a tag group or, in `path` mode, with a tag; false for one placed by its path alone.
 */
const isPlacedByTag = (operation: Operation): boolean =>
  operation.sdkGroupName !== undefined ||
  (Boolean(operation.service) && operation.service !== untaggedServiceName)

/**
 * Order operations by who keeps a contested name.
 * @param operations - Operations in any order.
 * @returns A sorted copy: operations placed by tag first, then the others, each in document order. Operations without a recorded position keep their given order after those that have one.
 */
const byNamePriority = (operations: readonly Operation[]): Operation[] =>
  [...operations].sort(
    (left, right) =>
      Number(!isPlacedByTag(left)) - Number(!isPlacedByTag(right)) ||
      (left.documentIndex ?? Infinity) - (right.documentIndex ?? Infinity),
  )

/**
 * Build the warning for one renamed method.
 * @param operation - Operation before the rename; it locates the warning.
 * @param publicName - Name the method is generated under.
 * @returns A non-blocking warning shaped like the per-service one.
 */
const methodRenameIssue = (
  operation: Operation,
  publicName: string,
): GenerationIssue => ({
  blocking: false,
  code: methodRenameCode,
  message: `Resolved duplicate operation export name "${operation.name}" as "${publicName}".`,
  severity: 'warning',
  sourceLocation: {
    kind: 'operation',
    operationId: operation.id ?? undefined,
    operationName: operation.name,
    pointer: operationPointer(operation.path, operation.method),
  },
})

/**
 * Choose the lowest numeric suffix that frees a name.
 * @param name - Contested method name.
 * @param taken - Names the class already declares, as `normalizePublicName` folds them.
 * @returns The name followed by the first of 1, 2, 3… that no member has.
 */
const suffixedName = (name: string, taken: ReadonlySet<string>): string => {
  let suffix = 1
  while (taken.has(normalizePublicName(`${name}${suffix}`))) suffix += 1
  return `${name}${suffix}`
}

/**
 * Rename the methods of one class that another member already has.
 * @param members - Operations of the class, in priority order; a colliding one is renamed in place.
 * @returns One warning per renamed method, each with the operation's position for ordering.
 */
const disambiguateClass = (
  members: readonly Operation[],
): Array<{ issue: GenerationIssue; position: number }> => {
  const taken = new Set(
    inheritedResourceOperationNames.map(normalizePublicName),
  )
  const contested = members.filter((operation) => {
    const key = normalizePublicName(operation.name)
    if (taken.has(key)) return true
    taken.add(key)
    return false
  })
  return contested.map((operation) => {
    const publicName = suffixedName(operation.name, taken)
    taken.add(normalizePublicName(publicName))
    const issue = methodRenameIssue(operation, publicName)
    operation.name = publicName
    return { issue, position: operation.documentIndex ?? Infinity }
  })
}

/**
 * Give every method of every resource class a name of its own.
 * @param operations - All operations of the SDK, already named within their services and, in `tag` mode, stamped; a colliding one is renamed in place.
 * @returns One warning per renamed method, in document order. Empty unless operations of two services share a class.
 */
export const disambiguateSharedResources = (
  operations: readonly Operation[],
): GenerationIssue[] => {
  const classes = new Map<string, Operation[]>()
  for (const operation of byNamePriority(operations)) {
    const key = resourceKey(operation)
    classes.set(key, [...(classes.get(key) ?? []), operation])
  }
  return [...classes.values()]
    .flatMap(disambiguateClass)
    .sort((left, right) => left.position - right.position)
    .map(({ issue }) => issue)
}
