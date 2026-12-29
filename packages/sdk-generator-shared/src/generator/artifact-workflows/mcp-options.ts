import { credentialVariable } from './mcp-credential-env'
import type { AuthMapping } from './mcp-options.types'
export type { AuthMapping } from './mcp-options.types'
import { z } from 'zod'
import { record, workflowFailure } from './core'
import type { CanonicalOpenApi, ContractOperation, JsonObject } from './types'

import { mcpOptionsSchema } from './contracts'
export { mcpOptionsSchema } from './contracts'
export type { McpOptions, NormalizedMcpOptions } from './contracts'

/**
 * Readable environment name for MCP generation and execution.
 * @param prefix - Prefix used for names or owned temporary paths.
 * @param value - Value examined or transformed by the declared operation.
 * @param used - Invocation-local previously allocated identities.
 * @returns The `string` result.
 */
const readableEnvironmentName = (
  prefix: string,
  value: string,
  used: Map<string, number>,
): string => {
  const base = `${prefix}_${
    value
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'VALUE'
  }`
  const count = (used.get(base) ?? 0) + 1
  used.set(base, count)
  return count === 1 ? base : `${base}${count}`
}

/**
 * Mcp authentication for MCP generation and execution.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param operations - Selected operations in their existing declaration order.
 * @returns The `AuthMapping[]` result.
 */
export const mcpAuthentication = (
  canonical: CanonicalOpenApi,
  operations: readonly ContractOperation[],
): AuthMapping[] => {
  const definitions = record(
    record(canonical.document.components).securitySchemes,
  )
  const usedEnvironmentNames = new Map<string, number>()
  // Variable names given so far; see `mcp-credential-env.ts`.
  const takenVariables = new Set<string>()

  /**
   * Mappings for MCP generation and execution.
   */
  const mappings: AuthMapping[] = [
    ...new Set(
      operations.flatMap((operation) =>
        operation.security.flatMap((requirement) => Object.keys(requirement)),
      ),
    ),
  ]
    .sort()
    .map((scheme) => {
      const definition = record(definitions[scheme])
      const base = readableEnvironmentName(
        'SPECEMIT',
        scheme,
        usedEnvironmentNames,
      )
      if (
        definition.type === 'apiKey' &&
        (definition.in === 'header' || definition.in === 'query') &&
        typeof definition.name === 'string'
      )
        return {
          scheme,
          type: 'apiKey' as const,
          location: definition.in,
          name: definition.name,
          environment: [credentialVariable(base, 'KEY', takenVariables)],
        }
      if (
        definition.type === 'http' &&
        String(definition.scheme).toLowerCase() === 'basic'
      )
        return {
          scheme,
          type: 'basic' as const,
          environment: [
            credentialVariable(base, 'USERNAME', takenVariables),
            credentialVariable(base, 'PASSWORD', takenVariables),
          ],
        }
      if (
        definition.type === 'oauth2' ||
        (definition.type === 'http' &&
          String(definition.scheme).toLowerCase() === 'bearer')
      )
        return {
          scheme,
          type: 'bearer' as const,
          environment: [credentialVariable(base, 'TOKEN', takenVariables)],
        }
      throw workflowFailure(
        'MCP_AUTH_UNSUPPORTED',
        'mcp-auth',
        'This operation uses an unsupported authentication scheme.',
        `/components/securitySchemes/${scheme}`,
      )
    })
  for (const operation of operations)
    for (const requirement of operation.security) {
      /**
       * Targets for MCP generation and execution.
       */
      const targets = Object.keys(requirement).map((name) => {
        const mapping = mappings.find((item) => item.scheme === name)!
        return mapping.type === 'apiKey'
          ? `${mapping.location}:${mapping.location === 'header' ? mapping.name!.toLowerCase() : mapping.name}`
          : 'header:authorization'
      })
      if (new Set(targets).size !== targets.length)
        throw workflowFailure(
          'MCP_AUTH_COLLISION',
          'mcp-auth',
          'AND authentication schemes write the same credential field.',
          operation.pointer,
        )
    }
  return mappings
}

/**
 * Runtime-owned credentials are never accepted as ordinary tool arguments.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param auth - Auth supplied to this operation under its declared contract.
 * @returns The `JsonObject[]` result.
 */
export const mcpPublicParameters = (
  operation: ContractOperation,
  auth: readonly AuthMapping[],
) =>
  operation.parameters.filter((parameter) => {
    const name = String(parameter.name)
    if (
      parameter.in === 'header' &&
      [
        'authorization',
        'proxy-authorization',
        'host',
        'content-length',
        'cookie',
      ].includes(name.toLowerCase())
    )
      return false
    return !auth.some(
      (mapping) =>
        operation.security.some((requirement) =>
          Object.hasOwn(requirement, mapping.scheme),
        ) &&
        mapping.location === parameter.in &&
        (parameter.in === 'header'
          ? mapping.name?.toLowerCase() === name.toLowerCase()
          : mapping.name === name),
    )
  })

/**
 * Mcp tool annotations for MCP generation and execution.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `JsonObject` result.
 */
export const mcpToolAnnotations = (
  operation: ContractOperation,
): JsonObject => {
  const readOnly = ['GET', 'HEAD', 'OPTIONS'].includes(operation.method)
  const defaults: JsonObject = {
    readOnlyHint: readOnly,
    destructiveHint: !readOnly,
    idempotentHint: ['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE'].includes(
      operation.method,
    ),
    openWorldHint: true,
  }
  const override = operation.operation['x-mcp-annotations']
  if (override === undefined) return defaults
  const parsed = z
    .strictObject({
      readOnlyHint: z.boolean().optional(),
      destructiveHint: z.boolean().optional(),
      idempotentHint: z.boolean().optional(),
      openWorldHint: z.boolean().optional(),
      title: z.string().max(200).optional(),
    })
    .safeParse(override)
  if (!parsed.success)
    throw workflowFailure(
      'MCP_INVALID_ANNOTATIONS',
      'mcp-options',
      'Invalid MCP annotation override.',
      `${operation.pointer}/x-mcp-annotations`,
    )
  return { ...defaults, ...parsed.data }
}

/**
 * Include the server URL in the identity so equal variable names on different servers remain independent.
 * @param servers - OpenAPI server alternatives in their declared order.
 * @returns The `{ [k: string]: string; }` result.
 */
export const mcpServerEnvironment = (servers: readonly JsonObject[]) =>
  (() => {
    const used = new Map<string, number>()
    return Object.fromEntries(
      servers.flatMap((server) =>
        Object.keys(record(server.variables))
          .sort()
          .map((name) => [
            `${server.url}:${name}`,
            readableEnvironmentName('SPECEMIT_SERVER', name, used),
          ]),
      ),
    )
  })()
