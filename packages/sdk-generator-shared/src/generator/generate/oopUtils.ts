import camelcase from 'camelcase'

import type { Operation } from '../../openapi/common/interfaces/client'
import { reservedWordsRegExp } from '../../utils/core/reservedWords'
import { untaggedServiceName } from './sdkGrouping.constants'
import {
  sdkMethodCallPath,
  unallocatedSdkResourcePath,
} from './sdkResourcePaths'

/**
 * Static path segments for portable generator contracts.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @returns The `string[]` result.
 */
const staticPathSegments = (operationPath: string): string[] =>
  operationPath
    .split('/')
    .filter(Boolean)
    .filter((segment) => !segment.startsWith('{') && !segment.endsWith('}'))

/**
 * Generic resource suffixes used by portable generator contracts.
 */
const genericResourceSuffixes = new Set([
  'api',
  'apis',
  'controller',
  'controllers',
  'resource',
  'resources',
  'service',
  'services',
])

/**
 * Unsafe identifiers used by portable generator contracts.
 */
const unsafeIdentifiers = new Set(['constructor'])

/**
 * Valid identifier reg exp used by portable generator contracts.
 */
const validIdentifierRegExp = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/**
 * Identifier input for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @param fallback - Default used when the primary value is unavailable.
 * @returns The `string` result.
 */
const identifierInput = (value: string, fallback: string): string =>
  (value || fallback).replace(/[^A-Za-z0-9_$]+/g, '-')

/**
 * Resource comparison base for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const resourceComparisonBase = (value: string): string => {
  /**
   * Tokens for portable generator contracts.
   */
  const tokens = value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((token) => token.toLowerCase())

  while (
    tokens.length > 1 &&
    genericResourceSuffixes.has(tokens[tokens.length - 1] ?? '')
  ) {
    tokens.pop()
  }

  return tokens.join('')
}

/**
 * Singular resource variant for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const singularResourceVariant = (value: string): string => {
  if (value.endsWith('ies') && value.length > 3) {
    return `${value.slice(0, -3)}y`
  }

  if (value.endsWith('s') && !value.endsWith('ss') && value.length > 1) {
    return value.slice(0, -1)
  }

  return value
}

/**
 * Resource comparison variants for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `Set<string>` result.
 */
const resourceComparisonVariants = (value: string): Set<string> => {
  const base = resourceComparisonBase(value)
  return new Set([base, singularResourceVariant(base)].filter(Boolean))
}

/**
 * Test redundant resource name under the portable generator contract.
 * @param namespaceName - Name of the emitted type or resource namespace.
 * @param resourceName - Public resource name after the existing normalization rules.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const isRedundantResourceName = (
  namespaceName: string,
  resourceName: string,
): boolean => {
  const namespaceVariants = resourceComparisonVariants(namespaceName)
  const resourceVariants = resourceComparisonVariants(resourceName)

  return [...resourceVariants].some((variant) => namespaceVariants.has(variant))
}

/**
 * To identifier for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @param fallback - Default used when the primary value is unavailable.
 * @returns The `string` result.
 */
export const toIdentifier = (value: string, fallback: string): string => {
  const input = identifierInput(value, fallback)
  const identifier = camelcase(input, { pascalCase: false })
  if (
    validIdentifierRegExp.test(identifier) &&
    !identifier.match(reservedWordsRegExp) &&
    !unsafeIdentifiers.has(identifier)
  ) {
    return identifier
  }

  const prefixedIdentifier = camelcase(`${fallback}-${input}`, {
    pascalCase: false,
  })
  return /^[A-Za-z_$]/.test(prefixedIdentifier) &&
    validIdentifierRegExp.test(prefixedIdentifier) &&
    !prefixedIdentifier.match(reservedWordsRegExp) &&
    !unsafeIdentifiers.has(prefixedIdentifier)
    ? prefixedIdentifier
    : fallback
}

/**
 * To pascal identifier for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @param fallback - Default used when the primary value is unavailable.
 * @returns The `string` result.
 */
export const toPascalIdentifier = (value: string, fallback: string): string => {
  const input = identifierInput(value, fallback)
  const identifier = camelcase(input, { pascalCase: true })
  if (validIdentifierRegExp.test(identifier)) {
    return identifier
  }

  const prefixedIdentifier = camelcase(`${fallback}-${input}`, {
    pascalCase: true,
  })
  return validIdentifierRegExp.test(prefixedIdentifier)
    ? prefixedIdentifier
    : camelcase(fallback, { pascalCase: true })
}

/**
 * To sdk file segment for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @param fallback - Default used when the primary value is unavailable.
 * @returns The `string` result.
 */
export const toSdkFileSegment = (value: string, fallback: string): string =>
  (value || fallback)
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || fallback

/**
 * Name the namespace of an operation.
 * @param operation - Operation to place; `sdkGroupName` is set only when the SDK groups by tag.
 * @returns The stamped tag group when there is one, otherwise the first static path segment, or `api` for a path without one.
 */
export const getOperationNamespaceName = (operation: Operation): string =>
  operation.sdkGroupName ?? staticPathSegments(operation.path)[0] ?? 'api'

/**
 * Name the resource of an operation inside its namespace.
 * @param operation - Operation to place; `sdkGroupName` is set only when the SDK groups by tag.
 * @returns The stamped tag group when there is one, which makes the resource the namespace's direct resource (`sdk.chat.method`). Otherwise the tag, or the namespace itself when the tag only repeats it, or for an untagged operation the second static path segment.
 */
export const getOperationResourceName = (operation: Operation): string => {
  if (operation.sdkGroupName !== undefined) return operation.sdkGroupName
  const namespaceName = getOperationNamespaceName(operation)

  if (operation.service && operation.service !== untaggedServiceName) {
    return isRedundantResourceName(namespaceName, operation.service)
      ? namespaceName
      : operation.service
  }

  return staticPathSegments(operation.path)[1] ?? namespaceName
}

/**
 * Resolve sdk method path from the supplied portable generator contracts inputs.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
export const getSdkMethodPath = (operation: Operation): string =>
  sdkMethodCallPath(
    operation.sdkResourcePath ??
      unallocatedSdkResourcePath(
        getOperationNamespaceName(operation),
        getOperationResourceName(operation),
      ),
    operation.name,
  )

/**
 * Resolve sdk class name from the supplied portable generator contracts inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
export const getSdkClassName = ({
  configuredName,
  outputPath,
  title,
}: {
  /**
   * Configured name retained by the portable generator contract.
   */
  configuredName?: string | undefined

  /**
   * Output path retained by the portable generator contract.
   */
  outputPath: string

  /**
   * Title retained by the portable generator contract.
   */
  title?: string | undefined
}): string => {
  return toPascalIdentifier(configuredName || 'SdkClient', 'SdkClient')
}
