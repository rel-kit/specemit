/**
 * Generates a self-contained MCP server project from a canonical OpenAPI
 * contract: operation selection, the embedded SDK, Handlebars-rendered server
 * files, formatting, static TypeScript verification and a stored zip archive.
 * Templates are read through `AssetLocator` (default: this package's
 * `templates/mcp`), and `makeMcpLive(platform)` composes the generation
 * service with templates, verification and the embedded SDK generator over a
 * caller-selected platform; `McpLive` is the Bun default. Failures surface as
 * `ArtifactWorkflowError`.
 */
import type { McpRuntimeDefinition } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-runtime.types'
import * as Cache from 'effect/Cache'
import * as Context from 'effect/Context'
import * as Exit from 'effect/Exit'
import * as Layer from 'effect/Layer'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { resolveDependencyRoot } from '@specemit/sdk-generator-shared/dependencies.node'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { fileURLToPath } from 'node:url'
import type { JobPhase } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { AssetLocator } from '@specemit/sdk-generator-shared/asset-locator.service'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import Handlebars from 'handlebars'
import { format } from 'prettier'
import {
  record,
  stableJson,
  workflowError,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import {
  mcpRuntimeOperationSchema,
  mcpRuntimeDefinitionSchema,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-runtime.schemas'
import {
  mcpAuthentication,
  mcpServerEnvironment,
  mcpPublicParameters,
  mcpOptionsSchema,
  mcpToolAnnotations,
  type McpOptions,
  type AuthMapping,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-options'
import { selectMcpOperations } from '@specemit/sdk-generator-shared/generator/artifact-workflows/selection'
import { resolveObject } from '@specemit/sdk-generator-shared/specification.utils'
import {
  generateMcpSdk,
  resolveSdkOperationNames,
} from '@specemit/sdk-generator-core/generator/artifact-workflows/sdk'
import { toIdentifier } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { createArtifactManifest } from '@specemit/sdk-generator-shared/generator/artifact-workflows/manifest'
import { createStoredZipArchive } from '@specemit/sdk-generator-shared/generator/artifact-workflows/archive'
import { makeVerificationLive } from '@specemit/sdk-generator-core/generator/artifact-workflows/verification'
import { makeGeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import { GeneratorService } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorService'
import { BunGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.bun'
import type { GeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.types'
import type {
  ArtifactDiagnostic,
  ArtifactFile,
  CanonicalOpenApi,
  ContractOperation,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Clean media type for MCP generation and execution.
 * @param mediaType - Selected content type used to choose decoding, serialization or verification.
 * @returns The `string` result.
 */
const cleanMediaType = (mediaType: string): string =>
  (mediaType.split(';')[0] ?? '').trim().toLowerCase()

/**
 * Binary input used by MCP generation and execution.
 */
const binaryInput = {
  'x-specemit-binary': true,
  type: 'object',
  properties: {
    base64: {
      type: 'string',
      maxLength: 8 * 1024 * 1024,
      pattern:
        '^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$',
    },
    filename: {
      type: 'string',
      maxLength: 255,
      pattern: '^[^/\\\\]+$',
    },
    contentType: { type: 'string', maxLength: 200 },
  },
  required: ['base64'],
  additionalProperties: false,
}

/**
 * Input document for MCP generation and execution.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @returns The `JsonObject` result.
 */
const inputDocument = (document: JsonObject): JsonObject => {
  /**
   * Convert for MCP generation and execution.
   * @param value - Value examined or transformed by the declared operation.
   * @returns The `unknown` result.
   */
  const convert = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(convert)
    if (value === null || typeof value !== 'object') return value
    const schema = record(value)
    if (schema.type === 'string' && schema.format === 'binary')
      return binaryInput
    return Object.fromEntries(
      Object.entries(schema).map(([key, child]) => [
        key,
        ['example', 'examples', 'default', 'enum', 'const'].includes(key)
          ? child
          : convert(child),
      ]),
    )
  }
  return record(convert(document))
}

/**
 * Scalar parameter for MCP generation and execution.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @param value - Value examined or transformed by the declared operation.
 * @param seen - Invocation-local visited identities used to avoid repeated traversal.
 * @returns True when the documented predicate holds; false otherwise.
 */
const scalarParameter = (
  document: JsonObject,
  value: unknown,
  seen = new Set<unknown>(),
): boolean => {
  if (seen.has(value)) return false
  const next = new Set(seen).add(value)
  const schema = resolveObject(document, value)
  const types = Array.isArray(schema.type) ? schema.type : [schema.type]
  if (
    schema.type === undefined &&
    !Array.isArray(schema.enum) &&
    !Object.hasOwn(schema, 'const') &&
    !['allOf', 'anyOf', 'oneOf'].some((key) => Array.isArray(schema[key]))
  )
    return false
  if (
    types.some((type) => ['object', 'array'].includes(String(type))) ||
    schema.properties ||
    schema.items ||
    schema.additionalProperties
  )
    return false
  return ['allOf', 'anyOf', 'oneOf'].every(
    (key) =>
      !Array.isArray(schema[key]) ||
      schema[key].every((child) => scalarParameter(document, child, next)),
  )
}

/**
 * Operation schemas for MCP generation and execution.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param auth - Auth supplied to this operation under its declared contract.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @returns The computed result under the existing MCP generation and execution contract.
 */
const operationSchemas = (
  operation: ContractOperation,
  auth: readonly AuthMapping[],
  document: JsonObject,
) => {
  const diagnostics: ArtifactDiagnostic[] = []
  const properties: JsonObject = {}
  const required: string[] = []
  const binaryFields: string[] = []
  for (const location of ['path', 'query', 'header', 'cookie'] as const) {
    /**
     * Parameters for MCP generation and execution.
     */
    const parameters = mcpPublicParameters(operation, auth).filter(
      (parameter) => parameter.in === location,
    )
    for (const parameter of parameters) {
      const styles =
        location === 'path'
          ? ['simple', 'label', 'matrix']
          : location === 'query'
            ? ['form', 'spaceDelimited', 'pipeDelimited', 'deepObject']
            : location === 'header'
              ? ['simple']
              : ['form']
      if (
        parameter.content ||
        parameter.allowReserved === true ||
        (parameter.style !== undefined &&
          !styles.includes(String(parameter.style)))
      )
        throw workflowFailure(
          'MCP_PARAMETER_SERIALIZATION_UNSUPPORTED',
          'mcp-schema',
          'Parameter serialization is unsupported.',
          operation.pointer,
        )
      const schema = resolveObject(document, parameter.schema)
      const nested =
        schema.type === 'array'
          ? !scalarParameter(document, schema.items)
          : schema.type === 'object'
            ? (schema.additionalProperties !== false &&
                !scalarParameter(document, schema.additionalProperties)) ||
              Object.values(record(schema.properties)).some(
                (value) => !scalarParameter(document, value),
              )
            : !scalarParameter(document, schema)
      if (
        nested ||
        (parameter.style === 'deepObject' && schema.type !== 'object') ||
        (['spaceDelimited', 'pipeDelimited'].includes(
          String(parameter.style),
        ) &&
          (schema.type !== 'array' || parameter.explode === true))
      )
        throw workflowFailure(
          'MCP_PARAMETER_SHAPE_UNSUPPORTED',
          'mcp-schema',
          'This parameter shape has no supported unambiguous wire serialization.',
          operation.pointer,
        )
    }
    for (const parameter of parameters) {
      const name = toIdentifier(String(parameter.name), 'parameter')
      if (Object.hasOwn(properties, name))
        throw workflowFailure(
          'MCP_PARAMETER_NAME_COLLISION',
          'mcp-schema',
          `Multiple parameters map to the input property "${name}".`,
          operation.pointer,
        )
      properties[name] = parameter.schema ?? {}
      if (parameter.required === true || location === 'path')
        required.push(name)
    }
  }
  for (const match of operation.path.matchAll(/\{([^{}]+)\}/g))
    if (
      !operation.parameters.some(
        (parameter) => parameter.in === 'path' && parameter.name === match[1],
      )
    )
      throw workflowFailure(
        'MCP_PATH_PARAMETER_MISSING',
        'mcp-schema',
        'Path template has no declared path parameter.',
        operation.pointer,
      )
  const media = Object.keys(record(operation.requestBody?.content))
  const bodyMediaKey =
    media.find((type) => cleanMediaType(type) === 'application/json') ??
    media.find((type) => cleanMediaType(type).endsWith('+json')) ??
    media.find((type) =>
      [
        'application/x-www-form-urlencoded',
        'multipart/form-data',
        'text/plain',
        'application/octet-stream',
      ].includes(cleanMediaType(type)),
    ) ??
    media[0]
  const bodyMediaType =
    bodyMediaKey === undefined ? undefined : cleanMediaType(bodyMediaKey)
  if (media.length > 1)
    diagnostics.push({
      code: 'MCP_REQUEST_MEDIA_TYPE_SELECTED',
      phase: 'mcp-schema',
      severity: 'info',
      operationId: operation.operationId,
      pointer: operation.pointer,
      message: `MCP sends ${bodyMediaType}; other request formats remain in the source contract.`,
    })
  if (bodyMediaType) {
    if (
      ![
        'application/json',
        'application/x-www-form-urlencoded',
        'multipart/form-data',
        'text/plain',
        'application/octet-stream',
      ].includes(bodyMediaType) &&
      !bodyMediaType.endsWith('+json')
    )
      throw workflowFailure(
        'MCP_BODY_MEDIA_TYPE_UNSUPPORTED',
        'mcp-schema',
        'Unsupported request media type.',
        operation.pointer,
      )
    const mediaDefinition = record(
      record(operation.requestBody?.content)[bodyMediaKey!],
    )
    if (Object.keys(record(mediaDefinition.encoding)).length)
      throw workflowFailure(
        'MCP_BODY_ENCODING_UNSUPPORTED',
        'mcp-schema',
        'Custom request-body encoding is unsupported.',
        operation.pointer,
      )
    // OpenAPI 3.1 represents a raw binary body by its media type, without a schema.
    const schema =
      mediaDefinition.schema ??
      (bodyMediaType === 'application/octet-stream'
        ? { type: 'string', format: 'binary' }
        : {})
    const bodySchema = resolveObject(document, schema)
    validateBodyShape(document, bodySchema, bodyMediaType, operation.pointer)
    if (bodyMediaType === 'multipart/form-data')
      for (const [name, value] of Object.entries(
        record(bodySchema.properties),
      )) {
        const property = resolveObject(document, value)
        const item =
          property.type === 'array'
            ? resolveObject(document, property.items)
            : property
        if (item.type === 'string' && item.format === 'binary')
          binaryFields.push(name)
      }
    properties.body = schema
    if (operation.requestBody?.required === true) required.push('body')
  }
  const success: unknown[] = []
  const responseMediaTypes = new Set<string>()
  for (const [status, response] of Object.entries(operation.responses)) {
    if (!/^2(?:\d\d|XX)$/.test(status)) continue
    const content = record(record(response).content)
    if (status === '204' || status === '205' || !Object.keys(content).length)
      success.push({ type: 'null' })
    else {
      /**
       * Json media for MCP generation and execution.
       */
      const jsonMedia = Object.keys(content).filter(
        (type) =>
          cleanMediaType(type) === 'application/json' ||
          cleanMediaType(type).endsWith('+json'),
      )
      for (const media of jsonMedia.length ? jsonMedia : Object.keys(content)) {
        const normalizedMedia = cleanMediaType(media)
        const value = content[media]
        if (
          normalizedMedia !== 'application/json' &&
          !normalizedMedia.endsWith('+json') &&
          !normalizedMedia.startsWith('text/')
        )
          throw workflowFailure(
            'MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED',
            'mcp-schema',
            'Binary or non-text response media requires a dedicated response adapter.',
            operation.pointer,
          )
        responseMediaTypes.add(normalizedMedia)
        if (record(value).schema === undefined)
          diagnostics.push({
            code: 'MCP_OUTPUT_SCHEMA_UNAVAILABLE',
            phase: 'mcp-schema',
            severity: 'warning',
            operationId: operation.operationId,
            pointer: operation.pointer,
            message:
              'A success response has no declared schema; its data envelope accepts an unknown value.',
          })
        success.push(record(value).schema ?? {})
      }
    }
  }
  if (!success.length)
    diagnostics.push({
      code: 'MCP_OUTPUT_SCHEMA_UNAVAILABLE',
      phase: 'mcp-schema',
      severity: 'warning',
      operationId: operation.operationId,
      pointer: operation.pointer,
      message:
        'No explicit success response schema is declared; its data envelope accepts an unknown value.',
    })
  return {
    diagnostics,
    responseMediaTypes: [...responseMediaTypes],
    input: inputDocument({
      type: 'object',
      properties,
      required,
      additionalProperties: false,
    }),
    output: {
      type: 'object',
      properties: {
        data: success.length > 1 ? { anyOf: success } : success[0] ?? {},
      },
      required: ['data'],
      additionalProperties: false,
    },
    ...(bodyMediaType ? { bodyMediaType } : {}),
    ...(binaryFields.length ? { binaryFields } : {}),
  }
}

/**
 * Validate body shape for MCP generation and execution.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @param schema - JSON Schema contract, retaining references and applicable validation keywords.
 * @param media - Selected request or response media type.
 * @param pointer - JSON Pointer identifying the relevant source location.
 * @returns Completion after the synchronous state change or validation.
 */
const validateBodyShape = (
  document: JsonObject,
  schema: JsonObject,
  media: string,
  pointer: string,
) => {
  /**
   * Contains binary for MCP generation and execution.
   * @param value - Value examined or transformed by the declared operation.
   * @param seen - Invocation-local visited identities used to avoid repeated traversal.
   * @returns True when the documented predicate holds; false otherwise.
   */
  const containsBinary = (
    value: unknown,
    seen = new Set<unknown>(),
  ): boolean => {
    if (seen.has(value)) return false
    const next = new Set(seen).add(value)
    const resolved = resolveObject(document, value)
    if (resolved.format === 'binary') return true
    return Object.entries(resolved).some(
      ([key, child]) =>
        !['example', 'examples', 'default', 'enum', 'const'].includes(key) &&
        (Array.isArray(child)
          ? child.some((item) => containsBinary(item, next))
          : child && typeof child === 'object'
            ? containsBinary(child, next)
            : false),
    )
  }

  /**
   * Binary for MCP generation and execution.
   * @param value - Value examined or transformed by the declared operation.
   * @returns True when the documented predicate holds; false otherwise.
   */
  const binary = (value: unknown) => {
    const resolved = resolveObject(document, value)
    return resolved.type === 'string' && resolved.format === 'binary'
  }

  /**
   * Invalid for MCP generation and execution.
   * @returns No successful return; this branch raises the documented failure.
   */
  const invalid = () => {
    throw workflowFailure(
      'MCP_BODY_SHAPE_UNSUPPORTED',
      'mcp-schema',
      'This body shape cannot be faithfully serialized for its media type.',
      pointer,
    )
  }
  if (media === 'application/octet-stream') {
    if (!binary(schema)) invalid()
    return
  }
  if (media === 'text/plain' && schema.type !== 'string') invalid()
  if (
    media === 'multipart/form-data' ||
    media === 'application/x-www-form-urlencoded'
  ) {
    if (
      schema.type !== 'object' ||
      ['allOf', 'anyOf', 'oneOf'].some((key) => schema[key])
    )
      invalid()
    for (const value of [
      ...Object.values(record(schema.properties)),
      ...(typeof schema.additionalProperties === 'object'
        ? [schema.additionalProperties]
        : []),
    ]) {
      const resolved = resolveObject(document, value)
      const item =
        resolved.type === 'array'
          ? resolveObject(document, resolved.items)
          : resolved
      if (media === 'multipart/form-data') {
        if (!binary(item) && containsBinary(item)) invalid()
      } else if (!scalarParameter(document, item) || containsBinary(item))
        invalid()
    }
  } else if (containsBinary(schema)) invalid()
}

/**
 * This package's own MCP template location, used by the default `AssetLocator`.
 * @param filename - Template filename inside `templates/mcp`.
 * @returns The absolute template path next to this source module.
 */
const defaultTemplateLocation = (filename: string) =>
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../../templates/mcp',
    filename,
  )

/**
 * Read template for MCP generation and execution.
 * @param location - Absolute template path chosen by `AssetLocator`.
 * @param signal - Cancellation signal propagated to capable external operations.
 * @returns A Promise resolving to `string`; rejections retain the boundary's error translation.
 */
const readTemplate = (location: string, signal?: AbortSignal) =>
  readFile(location, { encoding: 'utf8', ...(signal ? { signal } : {}) })

/**
 * Read one located MCP template, translating the file-system rejection once.
 * @param location - Absolute template path returned by `AssetLocator`.
 * @returns A lazy, cancellable read; fails with `ArtifactWorkflowError` (phase `mcp`).
 */
const readLocatedTemplate = (location: string) =>
  Effect.tryPromise({
    /**
     * Run the boundary operation so the owning Effect can translate its exception or rejection.
     * @param signal - Cancellation signal propagated to capable external operations.
     * @returns A Promise resolving to `string`; rejections retain the boundary's error translation.
     */
    try: (signal) => readTemplate(location, signal),

    /**
     * Translate the external failure into the owning domain’s typed error while retaining its cause.
     * @param cause - Original failure value retained for typed recovery and diagnostics.
     * @returns The `ArtifactWorkflowError` result.
     */
    catch: (cause) => workflowError(cause, 'mcp'),
  })

/** Immutable MCP template inputs cached only within the owning Layer. */
export class McpAssetsService extends Context.Service<
  McpAssetsService,
  {
    /**
     * Read for MCP generation and execution.
     * @param filename - Source filename used for reading or diagnostic attribution.
     * @returns A lazy `Effect.Effect<string, ArtifactWorkflowError, never>`; execution and interruption belong to the caller's runtime.
     */
    readonly read: (
      filename: string,
    ) => Effect.Effect<string, ReturnType<typeof workflowError>>
  }
>()('@specemit/McpAssetsService') {
  /**
   * Acquire the dependencies and invocation-owned state for MCP generation and execution.
   * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
   */
  static readonly make = Effect.gen(function* () {
    // Captured once: every template of this Layer comes from the same asset location.
    const locator = yield* AssetLocator
    const cache = yield* Cache.makeWith(
      (filename: string) =>
        locator
          .locate({
            family: 'mcp',
            path: filename,
            defaultLocation: () => defaultTemplateLocation(filename),
          })
          .pipe(Effect.flatMap((location) => readLocatedTemplate(location))),
      {
        capacity: 5,

        /**
         * Retain successful immutable inputs for one hour and expire failed entries immediately.
         * @param exit - Completion outcome inspected for success, failure or interruption.
         * @returns The `0 | "1 hour"` result.
         */
        timeToLive: (exit) => (Exit.isSuccess(exit) ? '1 hour' : 0),
      },
    )
    return McpAssetsService.of({
      /**
       * Read for MCP generation and execution.
       * @param filename - Source filename used for reading or diagnostic attribution.
       * @returns A lazy `Effect.Effect<string, ArtifactWorkflowError, never>`; execution and interruption belong to the caller's runtime.
       */
      read: Effect.fn('mcp.assets.read')((filename: string) =>
        observeOperation('mcp.assets.read', Cache.get(cache, filename)),
      ),
    })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}

/**
 * Render and verify an MCP project with injected immutable assets and compiler capabilities.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param onPhase - Synchronous progress callback receiving retained workflow phase transitions.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const generateMcpProgram = Effect.fn('mcp.generate')(
  function* (
    canonical: CanonicalOpenApi,
    input: McpOptions = {},
    onPhase: (phase: JobPhase) => void = () => undefined,
  ) {
    const verification = yield* VerificationService
    const assets = yield* McpAssetsService
    const templateSources = new Map(
      yield* Effect.forEach(
        [
          'transport.ts.hbs',
          'http.ts.hbs',
          'index.ts.hbs',
          'tool-registrar.ts.hbs',
          'tool-response.ts.hbs',
        ],
        (filename) =>
          assets
            .read(filename)
            .pipe(Effect.map((content) => [filename, content] as const)),
        { concurrency: 5 },
      ),
    )
    const optionsResult = mcpOptionsSchema.safeParse(input)
    if (!optionsResult.success)
      return yield* Effect.fail(
        workflowFailure(
          'INVALID_MCP_OPTIONS',
          'options',
          'Invalid or unknown MCP options.',
          undefined,
          400,
        ),
      )
    const options = optionsResult.data
    const selection = selectMcpOperations(canonical.operations, options)

    /**
     * Blocking for MCP generation and execution.
     */
    const blocking = selection.diagnostics.find(
      (diagnostic) => diagnostic.severity === 'error',
    )
    if (blocking)
      return yield* Effect.fail(
        workflowFailure(blocking.code, blocking.phase, blocking.message),
      )
    const prepared = yield* Effect.try({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @returns The computed result under the existing MCP generation and execution contract.
       */
      try: () => {
        const auth = mcpAuthentication(canonical, selection.selected)

        /**
         * Server environment for MCP generation and execution.
         */
        const serverEnvironment = mcpServerEnvironment(
          selection.selected.flatMap((operation) => operation.servers),
        )
        const operationDiagnostics: ArtifactDiagnostic[] = []
        const runtimeTools: McpRuntimeDefinition['tools'] = []
        onPhase('schemas')
        const operationNames = resolveSdkOperationNames(selection.selected)
        const operationModels = new Map<
          string,
          ReturnType<typeof operationSchemas>
        >()
        const requestMediaTypes = new Map<string, string>()
        for (const operation of selection.selected) {
          const name = operationNames.get(operation.key)!
          const model = operationSchemas(operation, auth, canonical.document)
          operationModels.set(operation.key, model)
          if (model.bodyMediaType)
            requestMediaTypes.set(operation.key, model.bodyMediaType)
          operationDiagnostics.push(...model.diagnostics)
          const descriptor = mcpRuntimeOperationSchema.parse({
            id: name,
            method: operation.method,
            path: operation.path,
            parameters: operation.parameters.map((parameter) => ({
              name: parameter.name,
              in: parameter.in,
              ...(parameter.style ? { style: parameter.style } : {}),
              ...(parameter.explode !== undefined
                ? { explode: parameter.explode }
                : {}),
            })),
            servers: operation.servers.map((server) => ({
              url: String(server.url),
              ...(Object.keys(record(server.variables)).length
                ? {
                    variables: Object.fromEntries(
                      Object.entries(record(server.variables)).map(
                        ([name, value]) => {
                          const variable = record(value)
                          return [
                            name,
                            {
                              default: String(variable.default),
                              ...(Array.isArray(variable.enum)
                                ? { enum: variable.enum.map(String) }
                                : {}),
                            },
                          ]
                        },
                      ),
                    ),
                  }
                : {}),
            })),
            security: operation.security,
            ...(model.responseMediaTypes.length
              ? { responseMediaTypes: model.responseMediaTypes }
              : {}),
            ...(model.bodyMediaType
              ? {
                  bodyMediaType: model.bodyMediaType,
                  ...(model.binaryFields
                    ? { binaryFields: model.binaryFields }
                    : {}),
                }
              : {}),
          })
          runtimeTools.push({
            name,
            description:
              typeof operation.operation.summary === 'string'
                ? operation.operation.summary
                : `${operation.method} ${operation.path}`,
            inputSchema: model.input,
            outputSchema: model.output,
            annotations: mcpToolAnnotations(operation),
            operation: descriptor,
          })
        }
        onPhase('client')

        /**
         * Projected operations for MCP generation and execution.
         */
        const projectedOperations = selection.selected.map((operation) => {
          const media = requestMediaTypes.get(operation.key)
          const definition = record(
            Object.entries(record(operation.requestBody?.content)).find(
              ([key]) => cleanMediaType(key) === media,
            )?.[1],
          )
          const sdkDefinition = record(inputDocument(definition))
          return {
            ...operation,
            parameters: mcpPublicParameters(operation, auth),
            operation: media
              ? {
                  ...operation.operation,
                  requestBody: {
                    ...operation.requestBody,
                    content: {
                      [media]: {
                        ...sdkDefinition,
                        ...(media === 'application/octet-stream' &&
                        definition.schema === undefined
                          ? { schema: binaryInput }
                          : {}),
                      },
                    },
                  },
                }
              : operation.operation,
          }
        })
        return {
          auth,
          operationDiagnostics,
          operationModels,
          operationNames,
          projectedOperations,
          runtimeTools,
          serverEnvironment,
        }
      },
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'mcp'),
    })
    const {
      auth,
      operationDiagnostics,
      operationModels,
      operationNames,
      projectedOperations,
      runtimeTools,
      serverEnvironment,
    } = prepared
    const { domains, files: sdkFiles } = yield* generateMcpSdk(
      canonical,
      projectedOperations,
      operationNames,
    ).pipe(Effect.mapError((error) => workflowError(error, 'client')))
    const generated = yield* Effect.tryPromise({
      /**
       * Run the boundary operation so the owning Effect can translate its exception or rejection.
       * @param signal - Cancellation signal propagated to capable external operations.
       * @returns A Promise resolving to the declared result after owned asynchronous work completes.
       */
      try: async (signal) => {
        const hb = Handlebars.create()
        const templateContext = {
          authentication: JSON.stringify(auth),
          serverEnvironment: JSON.stringify(serverEnvironment),
          timeoutMs: String(options.timeoutMs),
          baseUrl: options.baseUrl
            ? JSON.stringify(options.baseUrl)
            : 'undefined',
        }

        /**
         * Build template while retaining the MCP generation and execution conventions.
         * @param filename - Source filename used for reading or diagnostic attribution.
         * @returns A Promise resolving to `string`; rejections retain the boundary's error translation.
         */
        const renderTemplate = async (filename: string) =>
          hb.compile(templateSources.get(filename)!, {
            noEscape: true,
            strict: true,
          })(templateContext)
        const files: ArtifactFile[] = [
          {
            path: 'src/utils/transport.ts',
            content: await renderTemplate('transport.ts.hbs'),
          },
          {
            path: 'src/utils/http.ts',
            content: await renderTemplate('http.ts.hbs'),
          },
          {
            path: 'src/index.ts',
            content: await renderTemplate('index.ts.hbs'),
          },
          {
            path: 'src/mcp/tool-registrar.ts',
            content: await renderTemplate('tool-registrar.ts.hbs'),
          },
          {
            path: 'src/mcp/tool-response.ts',
            content: await renderTemplate('tool-response.ts.hbs'),
          },
          ...sdkFiles,
        ]
        for (const domain of domains) {
          const toolsName = `${domain.identifier}Tools`
          const metadata = domain.operations
            .map(({ name, operation }) => {
              const title =
                typeof operation.operation.summary === 'string'
                  ? operation.operation.summary
                  : name
              const description =
                typeof operation.operation.description === 'string'
                  ? operation.operation.description
                  : title
              return `    ${JSON.stringify(name)}: {
      title: ${JSON.stringify(title)},
      description: ${JSON.stringify(description)},
      annotations: ${JSON.stringify(mcpToolAnnotations(operation))},
    },`
            })
            .join('\n\n')
          files.push({
            path: `src/sdk/${domain.resourceFile}.tools.ts`,
            content: `import { ToolRegistrar, type ToolMetadataMap } from '../../../mcp/tool-registrar.js';
import { ${domain.resourceClass} } from './${path.posix.basename(domain.resourceFile)}.js';
import { ${domain.schemaRegistry} } from './${path.posix.basename(domain.resourceFile)}.schemas.js';

export class ${toolsName} extends ToolRegistrar(${domain.resourceClass}, ${domain.schemaRegistry}) {
  static readonly tools = {
${metadata}
  } satisfies ToolMetadataMap<${domain.resourceClass}, typeof ${domain.schemaRegistry}>;
}
`,
          })

          const indexPath = `src/sdk/${path.posix.dirname(domain.resourceFile)}/index.ts`

          /**
           * Index for MCP generation and execution.
           */
          const index = files.findIndex((file) => file.path === indexPath)
          if (index >= 0)
            files[index] = {
              ...files[index]!,
              content: `${files[index]!.content}\nexport { ${toolsName} } from './${path.posix.basename(domain.resourceFile)}.tools.js';\n`,
            }
        }

        /**
         * Server variable lines for MCP generation and execution.
         */
        const serverVariableLines = Object.entries(serverEnvironment).map(
          ([key, environment]) =>
            `  if (env[${JSON.stringify(environment)}]) {
    serverVariables[${JSON.stringify(key)}] = env[${JSON.stringify(environment)}]!;
  }`,
        )

        /**
         * Domain registrations for MCP generation and execution.
         */
        const domainRegistrations = domains.flatMap((domain) =>
          domain.operations.map(({ name, operation }) => {
            const variable = `${toIdentifier(`${domain.resourceFile}-${name}`, 'resource')}Tools`
            const branches: string[] = []
            for (const requirement of operation.security) {
              /**
               * Mappings for MCP generation and execution.
               */
              const mappings = Object.keys(requirement).map((scheme) =>
                auth.find((mapping) => mapping.scheme === scheme),
              )
              if (!mappings.length) break
              if (mappings.some((mapping) => !mapping)) continue

              /**
               * Resolved for MCP generation and execution.
               */
              const resolved = mappings.filter(
                (mapping): mapping is (typeof auth)[number] => Boolean(mapping),
              )
              const condition = resolved
                .flatMap((mapping) => mapping.environment)
                .map((environment) => `env[${JSON.stringify(environment)}]`)
                .join(' && ')

              /**
               * Actions for MCP generation and execution.
               */
              const actions = resolved.map((mapping) => {
                const first = JSON.stringify(mapping.environment[0])
                if (mapping.type === 'apiKey' && mapping.location === 'query')
                  return `    ${variable}.setQuery({ ${JSON.stringify(mapping.name)}: env[${first}]! });`
                if (mapping.type === 'apiKey')
                  return `    ${variable}.setAuthHeaders({ ${JSON.stringify(mapping.name)}: env[${first}]! });`
                if (mapping.type === 'bearer')
                  return `    ${variable}.setAuthHeaders({ Authorization: \`Bearer \${env[${first}]}\` });`
                const second = JSON.stringify(mapping.environment[1])
                return `    ${variable}.setAuthHeaders({
      Authorization: \`Basic \${Buffer.from(\`\${env[${first}]}:\${env[${second}]}\`).toString('base64')}\`,
    });`
              })
              branches.push(
                `${branches.length ? '  else ' : '  '}if (${condition}) {\n${actions.join('\n')}\n  }`,
              )
            }
            return `  const ${variable} = new ${domain.identifier}Tools(sdk.client);
${branches.join('\n')}
  ${variable}.registerTools(server, [${JSON.stringify(name)}]);`
          }),
        )
        files.push({
          path: 'src/server.ts',
          content: `import { McpServer } from '@modelcontextprotocol/server';
import { SdkClient, type Config } from './sdk/index.js';
${domains.map((domain) => `import { ${domain.identifier}Tools } from './sdk/${domain.resourceFile}.tools.js';`).join('\n')}

/** Builds the SDK's shared base URL, timeout, and server-variable config. */
export function configFromEnvironment(env = process.env): Config {
  const serverVariables: Record<string, string> = {};
${serverVariableLines.join('\n')}
  const baseUrl = env.SPECEMIT_API_BASE_URL ?? ${options.baseUrl ? JSON.stringify(options.baseUrl) : 'undefined'};
  return {
    timeoutMs: ${String(options.timeoutMs)},
    ...(baseUrl ? { baseUrl } : {}),
    ...(Object.keys(serverVariables).length ? { serverVariables } : {}),
  };
}

/** Creates an isolated MCP server backed by one shared generated SDK client. */
export function createServer(config: Config = configFromEnvironment(), env = process.env) {
  const server = new McpServer({ name: ${JSON.stringify(options.name)}, version: '1.0.0' });
  const sdk = new SdkClient(config);
  // Each operation gets an isolated resource instance so credentials cannot cross tool boundaries.
${domainRegistrations.join('\n\n')}
  return server;
}
`,
        })
        const runtimeDefinition = mcpRuntimeDefinitionSchema.parse({
          schemaVersion: 1,
          name: options.name,
          source: {
            rawSha256: canonical.rawSha256,
            canonicalSha256: canonical.canonicalSha256,
          },
          timeoutMs: options.timeoutMs,
          ...(options.baseUrl ? { fixedBaseUrl: options.baseUrl } : {}),
          authentication: auth,
          serverEnvironment,
          components: record(canonical.document.components),
          tools: runtimeTools,
        })
        const dependencies: JsonObject = {
          '@modelcontextprotocol/server': '2.0.0',
          zod: '4.4.3',
          '@modelcontextprotocol/hono': '2.0.0',
          '@hono/node-server': '1.19.14',
          hono: '4.12.8',
        }
        files.push({
          path: 'package.json',
          content: stableJson({
            name: options.name,
            version: '1.0.0',
            private: true,
            type: 'module',
            engines: { node: '>=22' },
            scripts: {
              build: 'tsc',
              dev: 'bun run src/index.ts --http',
              start: 'node dist/index.js --http',
              'start:stdio': 'node dist/index.js',
            },
            dependencies,
            devDependencies: { typescript: '5.5.3', '@types/node': '20.12.14' },
          }),
        })
        files.push({
          path: 'tsconfig.json',
          content: stableJson({
            compilerOptions: {
              target: 'ES2022',
              module: 'NodeNext',
              moduleResolution: 'NodeNext',
              lib: ['ES2022', 'DOM', 'DOM.Iterable'],
              strict: true,
              skipLibCheck: true,
              outDir: 'dist',
              types: ['node'],
            },
            include: ['src/**/*.ts'],
          }),
        })
        const requiresRuntimeConfiguration =
          auth.length > 0 ||
          (!options.baseUrl &&
            selection.selected.some(
              (operation) => operation.servers.length === 0,
            ))
        if (requiresRuntimeConfiguration)
          files.push({
            path: '.env.example',
            content: [
              'SPECEMIT_API_BASE_URL=',
              ...Object.values(serverEnvironment)
                .sort()
                .map((name) => `${name}=`),
              ...auth.flatMap((mapping) =>
                mapping.environment.map((name) => `${name}=`),
              ),
              'SPECEMIT_MCP_HOST=127.0.0.1',
              'SPECEMIT_MCP_PORT=8787',
              'SPECEMIT_MCP_TOKEN=',
              'SPECEMIT_MCP_ALLOWED_HOSTS=localhost,127.0.0.1,[::1]',
              'SPECEMIT_MCP_ALLOWED_ORIGINS=localhost,127.0.0.1,[::1]',
              '',
            ].join('\n'),
          })
        files.push({
          path: 'README.md',
          content: `# ${options.name}

Generated from the canonical OpenAPI contract with ${selection.selected.length} tools.

## Install and run

\`\`\`bash
bun install
bun run dev
\`\`\`

\`bun run dev\` starts the Hono server directly from TypeScript. For the compiled production server, run \`bun run build\` followed by \`bun run start\`. Use \`bun run start:stdio\` only when an MCP client should launch the compiled server as a child process.

## MCP Inspector

Open the local stdio server directly from the source:

\`\`\`bash
bunx @modelcontextprotocol/inspector bun run src/index.ts
\`\`\`

Or start the Hono server and connect Inspector from another terminal:

\`\`\`bash
# Terminal 1
bun run dev

# Confirm this is the MCP server before opening Inspector.
curl --fail http://127.0.0.1:8787/health

# Terminal 2
bunx @modelcontextprotocol/inspector --server-url http://127.0.0.1:8787/mcp --transport http
\`\`\`

The HTTP server exposes \`/mcp\` and \`/health\`. If the health command returns HTML or a 404, another application owns that port; choose another \`SPECEMIT_MCP_PORT\` and use the same port in the Inspector URL. ${requiresRuntimeConfiguration ? 'Configure the environment-variable names listed in `.env.example`; no credential values are included.' : 'This contract needs no environment configuration for local startup.'}

\`SPECEMIT_MCP_TOKEN\` is optional inbound protection for the generated \`/mcp\` endpoint; it is not an API credential. When set, clients must send \`Authorization: Bearer <token>\`. Local development needs no token. For remote exposure, set it or provide equivalent authentication at a TLS reverse proxy, then configure the allowed hosts and origins.

## Project structure

- \`src/index.ts\` selects stdio or Hono HTTP and owns process startup and shutdown.
- \`src/server.ts\` creates the MCP server and explicitly registers each API domain.
- \`src/mcp/tool-registrar.ts\` turns selected SDK operations into MCP tools.
- \`src/mcp/tool-response.ts\` standardizes successful results and secret-safe errors.
- \`src/utils/http.ts\` owns HTTP configuration, optional bearer authentication, and request-size enforcement.
- \`src/sdk/\` is the generated SDK used by normal application integrations.
- Each SDK domain owns its resource, Zod schemas, TypeScript types, and optional \`<domain>.tools.ts\` metadata.

Tool inputs use the same flat object accepted by the generated SDK method. Request bodies use the \`body\` property. Inline files use base64 with optional \`filename\` and \`contentType\` fields; local paths and URLs are never read.

The shared SDK client owns the base URL. Authentication headers and query keys are configured once on each resource, so generated operation methods contain only relative paths and request data.

To expose another generated SDK operation, add its method name to the domain's static \`tools\` map. TypeScript rejects names that do not exist in both the resource and its schema registry.
`,
        })
        if (options.includeSource)
          files.push({
            path: 'openapi.json',
            content: stableJson(canonical.document),
          })
        if (options.includeDockerfile) {
          files.push({
            path: 'Dockerfile',
            content: `FROM oven/bun:1.3.10-alpine\nWORKDIR /app\nCOPY package.json ./\nRUN bun install --ignore-scripts\nCOPY tsconfig.json ./\nCOPY src ./src\nRUN bun run build\nUSER bun\nEXPOSE 8787\nCMD ["node", "dist/index.js", "--http"]\n`,
          })
        }
        const diagnostics = [
          ...canonical.diagnostics,
          ...selection.diagnostics,
          ...operationDiagnostics,
        ]
        for (let index = 0; index < files.length; index++) {
          const file = files[index]!
          if (file.path.endsWith('.ts'))
            files[index] = {
              ...file,
              content: await format(file.content, {
                parser: 'typescript',
                semi: false,
                singleQuote: true,
              }),
            }
        }
        const manifest = createArtifactManifest({
          canonical,
          artifactType: 'mcp-server',
          options,
          files,
          diagnostics,
          includedOperationIds: selection.selected.map(
            (operation) => operation.operationId,
          ),
        })
        return {
          files,
          manifest,
          diagnostics,
          authentication: auth,
          runtimeDefinition,
          filename: `${options.name}.zip`,
          archive: createStoredZipArchive(files),
        }
      },
      /**
       * Translate the external failure into the owning domain’s typed error while retaining its cause.
       * @param error - Failure inspected or translated at this boundary.
       * @returns The `ArtifactWorkflowError` result.
       */
      catch: (error) => workflowError(error, 'mcp'),
    })

    onPhase('verify')
    yield* verification.verify(generated.files)
    onPhase('archive')
    return generated
  },
  (program) =>
    observeOperation('mcp.generate', program, 'Info', (result) => ({
      files: result.files.length,
      operations: result.manifest.operationCount,
    })),
)

/**
 * Resolve each MCP production dependency from this declaring owner, for verification symlinks.
 * @returns Package directories keyed by dependency name; throws when one is not installed, which verification reports as unavailable.
 */
const mcpVerificationDependencies = () =>
  Object.fromEntries(
    [
      '@modelcontextprotocol/server',
      '@modelcontextprotocol/hono',
      '@hono/node-server',
      'hono',
      'zod',
      '@types/node',
    ].map((name) => [name, resolveDependencyRoot(name, import.meta.url)]),
  )

/**
 * MCP verification resolves each production dependency from its declaring owner.
 */
export const McpVerificationLive = makeVerificationLive(
  mcpVerificationDependencies,
)

/** Cohesive MCP artifact domain, composed with verification and immutable inputs.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class McpGenerationService extends Context.Service<
  McpGenerationService,
  {
    /**
     * Generate for MCP generation and execution.
     * @param args - Arguments forwarded in their declared order.
     * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
     */
    readonly generate: (
      ...args: Parameters<typeof generateMcpProgram>
    ) => Effect.Effect<
      Effect.Success<ReturnType<typeof generateMcpProgram>>,
      ReturnType<typeof workflowError>
    >
  }
>()('@specemit/McpGenerationService') {
  /**
   * Acquire the dependencies and invocation-owned state for MCP generation and execution.
   * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
   */
  static readonly make = Effect.gen(function* () {
    const verification = yield* VerificationService
    const assets = yield* McpAssetsService
    // Optional: `makeMcpLive` supplies a platform-specific SDK generator; without one the embedded SDK uses the Bun default.
    const generator = yield* Effect.serviceOption(GeneratorService)
    return McpGenerationService.of({
      /**
       * Generate for MCP generation and execution.
       * @param args - Arguments forwarded in their declared order.
       * @returns The computed result under the existing MCP generation and execution contract.
       */
      generate: (...args) =>
        generateMcpProgram(...args).pipe(
          Effect.provideService(VerificationService, verification),
          Effect.provideService(McpAssetsService, assets),
          (program) =>
            Option.match(generator, {
              onNone: () => program,
              onSome: (service) =>
                program.pipe(Effect.provideService(GeneratorService, service)),
            }),
        ),
    })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}

/**
 * Compose MCP generation with templates, verification and the embedded SDK generator over one platform.
 * @param platform - File-system, path and process services for verification and the embedded SDK; defaults to Bun.
 * @returns A Layer providing `McpGenerationService`; templates resolve through the `AssetLocator` in context when it is built.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const makeMcpLive = (
  platform: GeneratorPlatform = BunGeneratorPlatform,
) =>
  McpGenerationService.layer.pipe(
    Layer.provide(
      Layer.mergeAll(
        McpAssetsService.layer,
        makeVerificationLive(mcpVerificationDependencies, platform),
        makeGeneratorLive(platform),
      ),
    ),
  )

/** Default product Layer; native consumers can substitute identical capability contracts.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const McpLive = makeMcpLive()

/**
 * Preserve the provided Effect workflow with MCP-owned production dependencies.
 * @param args - Arguments forwarded in their declared order.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const generateMcp = (...args: Parameters<typeof generateMcpProgram>) =>
  Effect.gen(function* () {
    const mcp = yield* McpGenerationService
    return yield* mcp.generate(...args)
  }).pipe(Effect.provide(McpLive))
