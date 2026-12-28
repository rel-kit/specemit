/**
 * Pure steps behind the operation index: listing the methods of every path in
 * a deterministic order, choosing a generator-safe identifier that is unique
 * within the document, and projecting one operation with its inherited
 * parameters, request body, responses, security and servers resolved through
 * local references. `extractOperations` in `specification-operations.ts`
 * sequences these steps and records the identifier diagnostics.
 */
import { resolveObject } from '@specemit/sdk-generator-shared/specification.utils'
import {
  type ContractOperation,
  type JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  pointerToken,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import type { ContractValue, OperationEntry } from './specification.types'

/** HTTP methods of a Path Item Object that become generated operations. */
export const operationMethods = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
  'trace',
] as const

/**
 * Keep the object members of an array.
 * @param value - Candidate array from the contract.
 * @returns Its object members, or an empty list for any other value.
 */
const objects = (value: ContractValue): JsonObject[] =>
  Array.isArray(value) ? value.filter(isRecord) : []

/**
 * Keep the string members of an array.
 * @param value - Candidate array from the contract.
 * @returns Its string members, or an empty list for any other value.
 */
const strings = (value: ContractValue): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []

/**
 * List every method of every path in deterministic order.
 * @param document - Canonical OpenAPI document.
 * @returns Entries sorted by path, then in `operationMethods` order.
 */
export const collectEntries = (document: JsonObject): OperationEntry[] =>
  Object.entries(record(document.paths))
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([route, raw]) => {
      const pathItem = resolveObject(document, raw)
      return operationMethods.flatMap((method) => {
        const operation = pathItem[method]
        return isRecord(operation)
          ? [{ route, method, pathItem, operation }]
          : []
      })
    })

/**
 * Choose a generator-safe identifier that no earlier operation uses.
 * @param entry - Operation being named.
 * @param fromOperationId - True when the documentation identity came from the
 * author's `operationId`; otherwise a method-and-path hash is always appended.
 * @param used - Identifiers taken so far; the chosen one is added to it.
 * @returns The identifier for generated code.
 */
export const assignOperationId = (
  entry: OperationEntry,
  fromOperationId: boolean,
  used: Set<string>,
): string => {
  const { method, route, operation } = entry
  const source =
    typeof operation.operationId === 'string' ? operation.operationId : ''
  const base =
    (source || `${method}_${route}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/^[^a-zA-Z_]/, '_$&')
      .slice(0, 90) || 'operation'
  let operationId = base
  if (!fromOperationId || used.has(operationId))
    operationId = `${base}_${sha256(`${method} ${route}`).slice(0, 12)}`
  while (used.has(operationId)) operationId += '_'
  used.add(operationId)
  return operationId
}

/**
 * Merge path-level and operation-level parameters; the operation wins.
 * @param document - Contract the parameter references resolve against.
 * @param entry - Operation whose parameters are merged.
 * @returns Resolved parameters, unique by location and name.
 */
const mergeParameters = (
  document: JsonObject,
  entry: OperationEntry,
): JsonObject[] => {
  const parameters = new Map<string, JsonObject>()
  for (const parameter of [
    ...objects(entry.pathItem.parameters),
    ...objects(entry.operation.parameters),
  ]) {
    const resolved = resolveObject(document, parameter)
    parameters.set(`${resolved.in}:${resolved.name}`, resolved)
  }
  return [...parameters.values()]
}

/**
 * Project one operation into the canonical operation contract.
 * @param document - Contract its references resolve against.
 * @param entry - Operation to project.
 * @param key - Stable documentation key for the operation.
 * @param operationId - Identifier chosen by `assignOperationId`.
 * @returns The operation with inherited values resolved.
 */
export const toContractOperation = (
  document: JsonObject,
  entry: OperationEntry,
  key: string,
  operationId: string,
): ContractOperation => {
  const { route, method, pathItem, operation } = entry
  const originalId = operation.operationId
  return {
    key,
    operationId,
    ...(typeof originalId === 'string'
      ? { originalOperationId: originalId }
      : {}),
    method: method.toUpperCase(),
    path: route,
    pointer: `/paths/${pointerToken(route)}/${method}`,
    tags: strings(operation.tags),
    parameters: mergeParameters(document, entry),
    ...(operation.requestBody === undefined
      ? {}
      : { requestBody: resolveObject(document, operation.requestBody) }),
    responses: Object.fromEntries(
      Object.entries(record(operation.responses)).map(([code, response]) => [
        code,
        resolveObject(document, response),
      ]),
    ),
    security: objects(operation.security ?? document.security).map(
      (requirement) =>
        Object.fromEntries(
          Object.entries(requirement).map(([name, scopes]) => [
            name,
            strings(scopes),
          ]),
        ),
    ),
    servers: objects(operation.servers ?? pathItem.servers ?? document.servers),
    operation,
  }
}
