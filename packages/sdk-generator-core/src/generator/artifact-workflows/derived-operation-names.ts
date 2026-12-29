/**
 * Picks readable names for operations the contract gave no `operationId`.
 * Canonicalization assigns such an operation an identifier with a hash
 * (`get__drip_6220efaa81e2`), which is unique but turned every MCP tool of a
 * contract without operation ids into `getDrip6220Efaa81E2`, while the SDK
 * target names the same operation `getDrip` from its method and path.
 * `resolveSdkOperationNames` in `sdk.ts` asks this module first and falls back
 * to the hashed identifier only for a real collision.
 *
 * A derived name is used when it is a plain identifier and no other selected
 * operation would get the same name, compared without case. One longer than
 * 64 characters (the MCP tool name limit) is cut to the limit and ends in a
 * short hash of the operation, which is still shorter and more readable than
 * the hashed identifier.
 *
 * A name that a generated resource class inherits (`getHeaders`, `delete`)
 * takes the `1` the SDK gives it, so the tool and the SDK method stay the
 * same name. That holds for a derived name and, through
 * `explicitOperationName`, for an `operationId` the contract wrote itself.
 * Pure and synchronous.
 */
import type { ContractOperation } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { getOperationName } from '../../openapi/common/parser/operation'
import { isInheritedOperationName } from '../../openapi/common/utils/inheritedOperationNames'

/** Longest tool name an MCP client has to accept. */
const maxToolNameLength = 64

/** Characters of a name that is safe as a tool name and as a method name. */
const plainIdentifier = /^[A-Za-z_][A-Za-z0-9_]*$/

/**
 * Hash a string to seven lowercase letters.
 * @param text - Text to hash; the operation key (method and path).
 * @returns The 32-bit FNV-1a hash in base 26, letters only so the SDK's camel-casing leaves it as written.
 */
const letterHash = (text: string): string => {
  let hash = 0x811c9dc5
  for (const character of text)
    hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 0x01000193) >>> 0
  return [...hash.toString(26).padStart(7, '0')]
    .map((digit) => String.fromCharCode(97 + Number.parseInt(digit, 26)))
    .join('')
}

/**
 * Give an operation name the `1` the SDK appends to an inherited method name.
 * @param name - Operation name before collisions are resolved.
 * @returns `delete1` for `delete`, `getHeaders1` for `getHeaders`; any other name unchanged.
 */
const besideInherited = (name: string): string =>
  isInheritedOperationName(name) ? `${name}1` : name

/**
 * Name the SDK gives an operation that carries its own `operationId`.
 * @param operation - Selected canonical operation.
 * @returns The name of its identifier, with the `1` the SDK appends when a generated resource class already inherits that name, so `operationId: delete` is the tool and the method `delete1`.
 */
export const explicitOperationName = (operation: ContractOperation): string =>
  besideInherited(
    getOperationName(operation.path, operation.method, operation.operationId),
  )

/**
 * Name an operation would get before collisions between operations are resolved.
 * @param operation - Selected canonical operation.
 * @returns `explicitOperationName` when the contract wrote an `operationId`, otherwise the method-and-path name, also moved beside an inherited name. A method-and-path name longer than the tool name limit is cut to the limit, its last seven characters being a hash of the operation key so two long paths stay apart.
 */
const candidateName = (operation: ContractOperation): string => {
  if (operation.originalOperationId) return explicitOperationName(operation)
  const name = besideInherited(
    getOperationName(operation.path, operation.method),
  )
  if (name.length <= maxToolNameLength) return name
  const hash = letterHash(operation.key)
  return `${name.slice(0, maxToolNameLength - hash.length)}${hash}`
}

/**
 * Choose the method-and-path name of every operation that can safely use it.
 * @param operations - Selected operations in contract order.
 * @returns Names by operation `key`, only for operations without an `operationId` whose derived name is a plain identifier and unique in the selection. An operation missing from the map keeps its hashed identifier.
 */
export const derivedOperationNames = (
  operations: readonly ContractOperation[],
): ReadonlyMap<string, string> => {
  const counts = new Map<string, number>()
  for (const operation of operations) {
    const folded = candidateName(operation).toLocaleLowerCase('en-US')
    counts.set(folded, (counts.get(folded) ?? 0) + 1)
  }
  return new Map(
    operations.flatMap((operation) => {
      const name = candidateName(operation)
      const isFree = counts.get(name.toLocaleLowerCase('en-US')) === 1
      return operation.originalOperationId ||
        !isFree ||
        !plainIdentifier.test(name)
        ? []
        : [[operation.key, name] as const]
    }),
  )
}
