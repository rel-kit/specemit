import type { SpecificationServiceShape } from './specification.types'
export type { SpecificationServiceShape } from './specification.types'
import * as Schema from 'effect/Schema'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { CanonicalModelSchema } from '@specemit/sdk-generator-shared/canonical.schemas'
import {
  resolvePointer,
  resolveObject,
} from '@specemit/sdk-generator-shared/specification.utils'
export {
  resolvePointer,
  resolveObject,
} from '@specemit/sdk-generator-shared/specification.utils'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { parseDocument } from 'yaml'
import { upgrade } from '@scalar/openapi-upgrader'
import { validate } from '@scalar/openapi-validator'
import {
  createMethodPathOperationKey,
  resolveDocumentationOperationIdentities,
} from '@specemit/sdk-generator-shared/generator/generate/docs/ids'
import {
  artifactLimits,
  type ArtifactDiagnostic,
  type CanonicalOpenApi,
  type ContractOperation,
  type JsonObject,
  type SpecificationInput,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  pointerToken,
  record,
  stableJson,
  workflowError,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'

/**
 * Operation methods used by contract canonicalization.
 */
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
 * Data keys used by contract canonicalization.
 */
const dataKeys = new Set(['example', 'default', 'enum', 'const'])

/**
 * Map keys used by contract canonicalization.
 */
const mapKeys = new Set([
  'properties',
  'patternProperties',
  '$defs',
  'definitions',
  'schemas',
  'paths',
  'webhooks',
  'responses',
  'headers',
  'securitySchemes',
  'content',
  'links',
  'callbacks',
])

/**
 * Validate bounded JSON data before handing it to any third-party traversal.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns Completion after the synchronous state change or validation.
 */
export const assertSafeDocument = (input: unknown): void => {
  const ancestors = new Set<object>()
  let count = 0

  /**
   * Traverse nested contract canonicalization data using the owning operation's recursion state.
   * @param value - Value examined or transformed by the declared operation.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @param depth - Current traversal depth used for recursion or structural bounds.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (value: unknown, pointer: string, depth: number): void => {
    if (++count > artifactLimits.nodes || depth > artifactLimits.nesting)
      throw workflowFailure(
        'SPEC_STRUCTURE_LIMIT',
        'parse',
        'Document structure exceeds the configured limit.',
        pointer,
        413,
      )
    if (typeof value === 'number' && !Number.isFinite(value))
      throw workflowFailure(
        'INVALID_JSON_VALUE',
        'parse',
        'Document must contain JSON-compatible values.',
        pointer,
      )
    if (typeof value !== 'object' || value === null) return
    if (ancestors.has(value))
      throw workflowFailure(
        'CYCLIC_YAML_ALIAS',
        'parse',
        'Cyclic YAML aliases are not supported; use schema references.',
        pointer,
      )
    ancestors.add(value)
    for (const [key, child] of Object.entries(value)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype')
        throw workflowFailure(
          'UNSAFE_OBJECT_KEY',
          'parse',
          'Unsafe object key.',
          `${pointer}/${pointerToken(key)}`,
        )
      visit(child, `${pointer}/${pointerToken(key)}`, depth + 1)
    }
    ancestors.delete(value)
  }
  visit(input, '', 0)
}

/**
 * Decode bounded UTF-8 input as JSON or YAML and retain the exact uploaded source.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns The `{ source: string; document: JsonObject; format: "json" | "yaml"; }` result.
 */
export const parseSpecificationInput = (
  input: SpecificationInput,
): {
  /**
   * Source retained by the contract canonicalization contract.
   */
  source: string

  /**
   * Document retained by the contract canonicalization contract.
   */
  document: JsonObject

  /**
   * Format retained by the contract canonicalization contract.
   */
  format: 'json' | 'yaml'
} => {
  if (
    typeof input.content !== 'string' &&
    !(input.content instanceof Uint8Array)
  )
    throw workflowFailure(
      'INVALID_SPECIFICATION_INPUT',
      'parse',
      'Provide specification text or bytes.',
      undefined,
      400,
    )
  const size =
    typeof input.content === 'string'
      ? Buffer.byteLength(input.content)
      : input.content.byteLength
  if (size > artifactLimits.uploadBytes)
    throw workflowFailure(
      'UPLOAD_TOO_LARGE',
      'parse',
      'Upload must be 50 MiB or smaller.',
      undefined,
      413,
    )
  let source: string
  try {
    source =
      typeof input.content === 'string'
        ? input.content
        : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
            input.content,
          )
  } catch {
    throw workflowFailure(
      'INVALID_UTF8',
      'parse',
      'Upload is not valid UTF-8.',
      undefined,
      400,
    )
  }
  const text = source.replace(/^\uFEFF/, '').trim()
  if (!text)
    throw workflowFailure(
      'EMPTY_SPECIFICATION',
      'parse',
      'Specification is empty.',
      undefined,
      400,
    )
  const format = /^[\[{]/.test(text) ? 'json' : 'yaml'
  let parsed: unknown
  try {
    if (format === 'json') parsed = JSON.parse(text)
    else {
      const yaml = parseDocument(text, { uniqueKeys: true, schema: 'core' })
      if (yaml.errors.length) throw new Error('Invalid YAML')
      parsed = yaml.toJS({ maxAliasCount: 50 })
    }
  } catch {
    throw workflowFailure(
      'MALFORMED_SPECIFICATION',
      'parse',
      `Invalid ${format.toUpperCase()} document.`,
      undefined,
      400,
    )
  }
  assertSafeDocument(parsed)
  if (!isRecord(parsed))
    throw workflowFailure(
      'INVALID_SPECIFICATION',
      'parse',
      'Specification must be an object.',
    )
  return { source, document: parsed, format }
}

/**
 * Validate local contract references while treating example and extension payloads as inert data.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @returns Completion after the synchronous state change or validation.
 */
export const assertSafeReferences = (document: JsonObject): void => {
  /**
   * Traverse nested contract canonicalization data using the owning operation's recursion state.
   * @param value - Value examined or transformed by the declared operation.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @param mode - Operation mode selecting the applicable behavior branch.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (
    value: unknown,
    pointer: string,
    mode: 'contract' | 'map' | 'examples' | 'example' | 'data' = 'contract',
  ): void => {
    if (!value || typeof value !== 'object' || mode === 'data') return
    if (mode !== 'map' && mode !== 'examples' && isRecord(value)) {
      if (typeof value.$dynamicRef === 'string')
        throw workflowFailure(
          'OPENAPI_DYNAMIC_REF_UNSUPPORTED',
          'references',
          'Dynamic references are not supported.',
          pointer,
        )
      if (typeof value.$ref === 'string') {
        try {
          const seen = new Set<string>()
          let reference: unknown = value.$ref
          while (typeof reference === 'string' && !seen.has(reference)) {
            if (seen.size >= artifactLimits.referenceDepth)
              throw workflowFailure(
                'OPENAPI_REFERENCE_DEPTH',
                'references',
                'Reference traversal limit exceeded.',
                pointer,
                413,
              )
            seen.add(reference)
            reference = record(resolvePointer(document, reference)).$ref
          }
        } catch (error) {
          const failure = workflowError(error, 'references')
          throw workflowFailure(
            failure.code,
            failure.phase,
            failure.message,
            `${pointer}/$ref`,
          )
        }
      }
    }
    for (const [key, child] of Object.entries(value)) {
      const next =
        mode === 'map'
          ? 'contract'
          : mode === 'examples'
            ? 'example'
            : dataKeys.has(key) ||
                key.startsWith('x-') ||
                (mode === 'example' && key === 'value')
              ? 'data'
              : key === 'examples'
                ? Array.isArray(child)
                  ? 'data'
                  : 'examples'
                : mapKeys.has(key)
                  ? 'map'
                  : 'contract'
      visit(child, `${pointer}/${pointerToken(key)}`, next)
    }
  }
  visit(document, '')
}

/**
 * Objects for contract canonicalization.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `JsonObject[]` result.
 */
const objects = (value: unknown): JsonObject[] =>
  Array.isArray(value) ? value.filter(isRecord) : []

/**
 * Strings for contract canonicalization.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string[]` result.
 */
const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []

/**
 * Index OpenAPI methods in deterministic order, resolving inherited parameters and stable operation identities.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @param diagnostics - Ordered validation and conversion findings for the source contract.
 * @returns The `ContractOperation[]` result.
 */
export const extractOperations = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[] = [],
): ContractOperation[] => {
  /**
   * Entries for contract canonicalization.
   */
  const entries = Object.entries(record(document.paths))
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([route, raw]) => {
      const pathItem = resolveObject(document, raw)
      return operationMethods.flatMap((method) =>
        isRecord(pathItem[method])
          ? [
              {
                route,
                method,
                pathItem,
                operation: pathItem[method] as JsonObject,
              },
            ]
          : [],
      )
    })
  if (entries.length > artifactLimits.operations)
    throw workflowFailure(
      'OPERATION_LIMIT',
      'normalize',
      'Too many operations.',
      undefined,
      413,
    )

  /**
   * Identities for contract canonicalization.
   */
  const identities = resolveDocumentationOperationIdentities(
    entries.map((entry) => ({
      method: entry.method,
      path: entry.route,
      ...(typeof entry.operation.operationId === 'string'
        ? { operationId: entry.operation.operationId }
        : {}),
    })),
  )
  const used = new Set<string>()
  return entries.map(({ route, method, pathItem, operation }, index) => {
    const identity = identities[index]!
    const originalId =
      typeof operation.operationId === 'string'
        ? operation.operationId
        : undefined
    const key = identity.key ?? createMethodPathOperationKey(method, route)!
    const base =
      (originalId || `${method}_${route}`)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .replace(/^[^a-zA-Z_]/, '_$&')
        .slice(0, 90) || 'operation'
    let operationId = base
    if (identity.source !== 'operation-id' || used.has(operationId))
      operationId = `${base}_${sha256(`${method} ${route}`).slice(0, 12)}`
    while (used.has(operationId)) operationId += '_'
    used.add(operationId)
    const pointer = `/paths/${pointerToken(route)}/${method}`
    if (operationId !== originalId)
      diagnostics.push({
        code: originalId
          ? 'OPENAPI_OPERATION_ID_NORMALIZED'
          : 'OPENAPI_OPERATION_ID_GENERATED',
        severity: 'info',
        phase: 'normalize',
        message:
          'A deterministic generator identifier was assigned; the source identifier is unchanged.',
        pointer,
        operationId,
      })
    const parameters = new Map<string, JsonObject>()
    for (const parameter of [
      ...objects(pathItem.parameters),
      ...objects(operation.parameters),
    ]) {
      const resolved = resolveObject(document, parameter)
      parameters.set(`${resolved.in}:${resolved.name}`, resolved)
    }
    return {
      key,
      operationId,
      ...(originalId === undefined ? {} : { originalOperationId: originalId }),
      method: method.toUpperCase(),
      path: route,
      pointer,
      tags: strings(operation.tags),
      parameters: [...parameters.values()],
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
      servers: objects(
        operation.servers ?? pathItem.servers ?? document.servers,
      ),
      operation,
    }
  })
}

/**
 * Validate open api for contract canonicalization.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @returns Completion after the synchronous state change or validation.
 */
const validateOpenApi = (document: JsonObject): void => {
  const result = validate(document)
  if (!result.valid)
    throw workflowFailure(
      'INVALID_OPENAPI_DOCUMENT',
      'validate',
      'Document does not conform to its OpenAPI version.',
      typeof result.errors[0]?.path === 'string'
        ? result.errors[0].path
        : undefined,
    )
}

/**
 * Validate, upgrade and index an uploaded OpenAPI contract while retaining its original source identity.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param imported - Imported supplied to this operation under its declared contract.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const canonicalizeSpecification = (
  input: SpecificationInput,
  imported?: {
    /**
     * Document retained by the contract canonicalization contract.
     */
    document: JsonObject

    /**
     * Ordered contract diagnostics with stable codes, severity and source attribution.
     */
    diagnostics: ArtifactDiagnostic[]

    /**
     * Origins retained by the contract canonicalization contract.
     */
    origins: NonNullable<CanonicalOpenApi['provenance']['sourcePointers']>
  },
) =>
  Effect.try({
    /**
     * Run the boundary operation so the owning Effect can translate its exception or rejection.
     * @returns The `CanonicalOpenApi` result.
     */
    try: (): CanonicalOpenApi => {
      const {
        source,
        document: parsed,
        format,
      } = parseSpecificationInput(input)
      const postman =
        isRecord(parsed.info) &&
        typeof parsed.info.schema === 'string' &&
        Array.isArray(parsed.item)
      const sourceVersion = postman
        ? String(record(parsed.info).schema).includes('v2.0')
          ? '2.0'
          : '2.1'
        : String(parsed.openapi ?? parsed.swagger ?? '')
      if (
        !postman &&
        sourceVersion !== '2.0' &&
        !/^3\.[01]\.\d+$/.test(sourceVersion)
      )
        throw workflowFailure(
          'UNSUPPORTED_SPECIFICATION_VERSION',
          'parse',
          'Expected OpenAPI 3.0/3.1, Swagger 2.0, or Postman Collection v2.',
        )
      const diagnostics: ArtifactDiagnostic[] = []
      if (!postman) {
        assertSafeReferences(parsed)
        validateOpenApi(parsed)
      }
      if (postman && !imported)
        throw workflowFailure(
          'POSTMAN_IMPORT_REQUIRED',
          'parse',
          'Provide the Postman adapter projection through the compatibility facade.',
        )
      const document =
        imported?.document ?? record(upgrade(structuredClone(parsed), '3.1'))
      if (imported) diagnostics.push(...imported.diagnostics)
      assertSafeDocument(document)
      assertSafeReferences(document)
      validateOpenApi(document)
      const schemaCount = Object.keys(
        record(record(document.components).schemas),
      ).length
      if (
        Object.keys(record(document.paths)).length > artifactLimits.paths ||
        schemaCount > artifactLimits.schemas
      )
        throw workflowFailure(
          'SPECIFICATION_COUNT_LIMIT',
          'normalize',
          'Specification exceeds the configured path/schema limit.',
          undefined,
          413,
        )
      return {
        document,
        originalSource: source,
        sourceFormat: postman
          ? 'postman-collection'
          : `${sourceVersion === '2.0' ? 'swagger' : 'openapi'}-${format}`,
        sourceVersion,
        rawSha256: sha256(source),
        canonicalSha256: sha256(stableJson(document)),
        operations: extractOperations(document, diagnostics),
        schemaCount,
        webhookCount: Object.keys(record(document.webhooks)).length,
        diagnostics,
        provenance: {
          ...(imported ? { sourcePointers: imported.origins } : {}),
          trust: 'user_uploaded',
          contractCompleteness: postman ? 'inferred' : 'declared',
        },
      }
    },
    /**
     * Translate the external failure into the owning domain’s typed error while retaining its cause.
     * @param error - Failure inspected or translated at this boundary.
     * @returns The `ArtifactWorkflowError` result.
     */
    catch: (error) => workflowError(error, 'normalize'),
  }).pipe(
    Effect.flatMap((value) =>
      Schema.decodeUnknownEffect(CanonicalModelSchema)(value).pipe(
        Effect.mapError((cause) => workflowError(cause, 'normalize')),
      ),
    ),
    (program) =>
      observeOperation('spec.canonicalize', program, 'Info', (canonical) => ({
        operations: canonical.operations.length,
        diagnostics: canonical.diagnostics.length,
      })),
  )

/**
 * Substitutable domain capability for contract canonicalization.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class SpecificationService extends Context.Service<
  SpecificationService,
  SpecificationServiceShape
>()('@specemit/SpecificationService') {
  /**
   * Acquire the dependencies and invocation-owned state for contract canonicalization.
   * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
   */
  static readonly make = Effect.gen(function* () {
    return SpecificationService.of({ canonicalize: canonicalizeSpecification })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
