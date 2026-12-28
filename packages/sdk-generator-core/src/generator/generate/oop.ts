/**
 * Pure resource projections assembled by ArtifactService inside the generator's
 * invocation scope. Input validators and transport encoders must agree on the
 * in-memory representation before any emitted request reaches the network.
 * @see [Binary request regression](../../../tests/generator/binary-request.spec.ts)
 */
import type {
  JsonObject,
  ResourceOperation,
  ResourceGroup,
  NamespaceGroup,
} from './oop.types'
import { compiler, type Node } from '../compiler/index'
import camelCase from 'camelcase'
import type {
  Model,
  OpenApi,
  Operation,
  OperationParameter,
  Service,
} from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { escapeComment, unescapeName } from '../../utils/core/escape'
import { sortByName } from '../../utils/core/sort'
import { setUniqueTypeName, toType } from '../../utils/core/type'
import type { GeneratedSdkArtifactInput } from './artifacts'
import { createOperationExampleComment } from './examples'
import {
  operationDataTypeName,
  operationErrorTypeName,
  operationResponseTransformerTypeName,
  operationResponseTypeName,
  operationTypeMeta,
} from './services'
import { operationTypeNames } from './operationTypeNames'
import { collectSecurityRequirements, formatSecurityUsage } from './security'
import { toTypeScriptLiteral } from './sdkUsageSnippet'
import {
  responseValidationClientSource,
  responseValidationReadmeLines,
  responseValidationResourceMethod,
  responseValidationReturn,
  responseValidationTypeExports,
  responseValidationValueExports,
} from './responseValidation'
import {
  fallbackSdkExampleCall,
  sdkExampleLines,
  sdkExampleWithOptions,
} from './sdkExampleCall'
import { chooseOperationExampleCall } from './sdkExampleCall.operations'
import {
  getOperationNamespaceName,
  getOperationResourceName,
  getSdkClassName,
  toIdentifier,
  toPascalIdentifier,
  toSdkFileSegment,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import {
  collectSharedTypeImports,
  createTypeScriptFileContent,
  emptyModel,
  generateModelTypeNodes,
  generateType,
} from './types'
import { createMcpSchemaEmitter } from './schemaEmitter'
import { recordSchemaDiagnostics } from './schemaEmitter.issues'

/**
 * Http verb methods used by SDK generation.
 */
const httpVerbMethods = [
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
] as const

/**
 * Quote for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const quote = (value: string): string =>
  `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/**
 * Test success response under the SDK generation contract.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns True when the documented predicate holds; false otherwise.
 */
const hasSuccessResponse = (operation: Operation): boolean =>
  operation.responses.some((response) =>
    response.responseTypes.includes('success'),
  )

/**
 * Generated operation type name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param nameTransformer - Pure callback applying the existing public naming convention.
 * @returns The `string` result.
 */
const generatedOperationTypeName = (
  client: Client,
  operation: Operation,
  nameTransformer: (name: string) => string,
): string =>
  setUniqueTypeName({
    client,
    meta: operationTypeMeta(operation),
    nameTransformer,
  }).name || nameTransformer(operation.name)

/**
 * Response type name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
const responseTypeName = (client: Client, operation: Operation): string =>
  hasSuccessResponse(operation)
    ? operationTypeNames(client, operation).response
    : 'void'

/**
 * Data type name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
const dataTypeName = (client: Client, operation: Operation): string =>
  generatedOperationTypeName(client, operation, operationDataTypeName)

/**
 * Input type name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
const inputTypeName = (client: Client, operation: Operation): string =>
  operationTypeNames(client, operation).input

/**
 * Schema response type name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
const schemaResponseTypeName = (client: Client, operation: Operation): string =>
  operationTypeNames(client, operation).response

/**
 * Schema registry name for SDK generation.
 * @param fileSegment - Normalized segment used in generated file paths.
 * @returns The `string` result.
 */
const schemaRegistryName = (fileSegment: string): string =>
  `${toIdentifier(fileSegment, 'resource')}Schemas`

/**
 * Schema reference name for SDK generation.
 * @param reference - Source reference or immutable revision resolved against the supplied context.
 * @param direction - Request or response projection direction for schema constraints.
 * @returns The `string` result.
 */
const schemaReferenceName = (
  reference: string,
  direction: 'input' | 'output',
): string => {
  const token = decodeURIComponent(reference.split('/').at(-1) ?? 'Schema')
    .replace(/~1/g, '/')
    .replace(/~0/g, '~')
  return `${camelCase(token, { pascalCase: true })}${camelCase(direction, { pascalCase: true })}Schema`
}

/**
 * Shared schema references for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param names - Proposed names used for deterministic public identity allocation.
 * @returns The `Map<string, string>` result.
 */
const sharedSchemaReferences = (
  client: Client,
  names: ReadonlySet<string>,
): Map<string, string> => {
  const references = new Map<string, string>()
  for (const model of client.models)
    if (model.meta && (names.has(model.name) || names.has(model.meta.name)))
      for (const direction of ['input', 'output'] as const)
        references.set(
          `${direction}:${model.meta.$ref}`,
          schemaReferenceName(model.meta.$ref, direction),
        )
  return references
}

/**
 * Operation input key for SDK generation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `string` result.
 */
const operationInputKey = (parameter: OperationParameter): string =>
  parameter.in === 'body' || parameter.in === 'formData'
    ? 'body'
    : toIdentifier(parameter.name, parameter.prop || 'parameter')

/**
 * Model json schema for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `boolean | JsonObject` result.
 */
const modelJsonSchema = (model: Model): JsonObject | boolean => {
  const reference = model.$refs[0]
  if (model.export === 'reference' && reference) {
    return { $ref: reference }
  }

  let schema: JsonObject
  if (model.enum.length) {
    schema = { enum: model.enum.map(({ value }) => value) }
  } else if (model.export === 'array') {
    const item = Array.isArray(model.link) ? model.link[0] : model.link
    schema = {
      type: 'array',
      items: item
        ? modelJsonSchema(item)
        : reference
          ? { $ref: reference }
          : model.base
            ? { type: model.base }
            : {},
    }
  } else if (model.export === 'dictionary') {
    const value = Array.isArray(model.link) ? model.link[0] : model.link
    schema = {
      type: 'object',
      additionalProperties: value ? modelJsonSchema(value) : true,
    }
  } else if (
    model.export === 'all-of' ||
    model.export === 'any-of' ||
    model.export === 'one-of'
  ) {
    const branches = model.properties.length
      ? model.properties
      : Array.isArray(model.link)
        ? model.link
        : model.link
          ? [model.link]
          : []
    schema = {
      [model.export === 'all-of'
        ? 'allOf'
        : model.export === 'any-of'
          ? 'anyOf'
          : 'oneOf']: branches.map(modelJsonSchema),
    }
  } else if (model.properties.length || model.export === 'interface') {
    schema = {
      type: 'object',
      properties: Object.fromEntries(
        model.properties.map((property) => [
          unescapeName(property.name),
          modelJsonSchema(property),
        ]),
      ),
      required: model.properties
        .filter((property) => property.isRequired)
        .map((property) => unescapeName(property.name)),
      additionalProperties: false,
    }
  } else {
    const type = model.type || model.base
    schema =
      type === 'void' || type === 'null'
        ? { type: 'null' }
        : type === 'number'
          ? { type: 'number' }
          : type === 'boolean'
            ? { type: 'boolean' }
            : type === 'string' || type === 'binary'
              ? { type: 'string' }
              : {}
  }

  if (model.format) schema.format = model.format
  if (model.minimum !== undefined) schema.minimum = model.minimum
  if (model.maximum !== undefined) schema.maximum = model.maximum
  if (model.multipleOf !== undefined) schema.multipleOf = model.multipleOf
  if (model.minLength !== undefined) schema.minLength = model.minLength
  if (model.maxLength !== undefined) schema.maxLength = model.maxLength
  if (model.pattern !== undefined) schema.pattern = model.pattern
  if (model.minItems !== undefined) schema.minItems = model.minItems
  if (model.maxItems !== undefined) schema.maxItems = model.maxItems
  if (model.uniqueItems !== undefined) schema.uniqueItems = model.uniqueItems
  if (model.minProperties !== undefined)
    schema.minProperties = model.minProperties
  if (model.maxProperties !== undefined)
    schema.maxProperties = model.maxProperties

  return model.isNullable ? { anyOf: [schema, { type: 'null' }] } : schema
}

/**
 * Project operation inputs into the validators consumed by emitted methods.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns A strict input object whose binary request body matches the base64 encoder.
 */
const operationInputSchema = (operation: Operation): JsonObject => ({
  type: 'object',
  properties: Object.fromEntries(
    operation.parameters.map((parameter) => [
      operationInputKey(parameter),
      // Binary HTTP bodies use the same portable value as MCP tools; their raw
      // OpenAPI string schema describes wire bytes rather than this input object.
      parameter.in === 'body' &&
      parameter.mediaType?.split(';')[0]?.trim().toLowerCase() ===
        'application/octet-stream'
        ? { 'x-specemit-binary': true }
        : modelJsonSchema(parameter),
    ]),
  ),
  required: operation.parameters
    .filter((parameter) => parameter.isRequired)
    .map((parameter) => operationInputKey(parameter)),
  additionalProperties: false,
})

/**
 * Operation output schema for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `boolean | JsonObject` result.
 */
const operationOutputSchema = (operation: Operation): JsonObject | boolean => {
  /**
   * Success for SDK generation.
   */
  const success = operation.responses.filter((response) =>
    response.responseTypes.includes('success'),
  )
  if (!success.length) return { type: 'null' }
  return success.length === 1
    ? modelJsonSchema(success[0]!)
    : { anyOf: success.map(modelJsonSchema) }
}

/**
 * Parameter key union for SDK generation.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `string` result.
 */
const parameterKeyUnion = (parameters: readonly OperationParameter[]): string =>
  parameters.map((parameter) => quote(parameter.name)).join(' | ')

/**
 * Parameter pick for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `string` result.
 */
const parameterPick = (
  client: Client,
  operation: Operation,
  parameters: readonly OperationParameter[],
): string =>
  `Pick<${dataTypeName(client, operation)}, ${parameterKeyUnion(parameters)}>`

/**
 * Grouped parameter type for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `string` result.
 */
const groupedParameterType = (
  client: Client,
  operation: Operation,
  parameters: readonly OperationParameter[],
): string => {
  /**
   * Required for SDK generation.
   */
  const required = parameters.filter((parameter) => parameter.isRequired)

  /**
   * Optional for SDK generation.
   */
  const optional = parameters.filter((parameter) => !parameter.isRequired)

  /**
   * Parts for SDK generation.
   */
  const parts = [
    required.length ? parameterPick(client, operation, required) : undefined,
    optional.length
      ? `Partial<${parameterPick(client, operation, optional)}>`
      : undefined,
  ].filter((part): part is string => Boolean(part))

  return parts.join(' & ')
}

/**
 * Test required parameters under the SDK generation contract.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const hasRequiredParameters = (
  parameters: readonly OperationParameter[],
): boolean => parameters.some((parameter) => parameter.isRequired)

/**
 * Grouped alias name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param suffix - Name suffix appended by this allocation rule.
 * @returns The `string` result.
 */
const groupedAliasName = (
  client: Client,
  operation: Operation,
  suffix: string,
): string => {
  const dataName = dataTypeName(client, operation)
  const dataNameMatch = dataName.match(/^(.*)Data(\d*)$/)
  const baseName = dataNameMatch
    ? `${dataNameMatch[1]}${dataNameMatch[2]}`
    : toPascalIdentifier(operation.name, 'Operation')

  return `${baseName}${suffix}`
}

/**
 * Typed parameter alias for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param suffix - Name suffix appended by this allocation rule.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `string | undefined` result.
 */
const typedParameterAlias = (
  client: Client,
  operation: Operation,
  suffix: string,
  parameters: readonly OperationParameter[],
): string | undefined => {
  if (!parameters.length) {
    return undefined
  }

  return `export type ${groupedAliasName(client, operation, suffix)} = ${groupedParameterType(client, operation, parameters)};`
}

/**
 * Typed header alias for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `string | undefined` result.
 */
const typedHeaderAlias = (
  client: Client,
  operation: Operation,
  parameters: readonly OperationParameter[],
): string | undefined => {
  if (!parameters.length) {
    return undefined
  }

  return `export type ${groupedAliasName(client, operation, 'Headers')} = ClientHeaders & ${groupedParameterType(client, operation, parameters)};`
}

/**
 * Typed options alias for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string | undefined` result.
 */
const typedOptionsAlias = (
  client: Client,
  operation: Operation,
): string | undefined => {
  if (!operation.parametersCookie.length) {
    return undefined
  }

  const optional = hasRequiredParameters(operation.parametersCookie) ? '' : '?'
  return `export type ${groupedAliasName(client, operation, 'Options')} = {\n  cookies${optional}: ${groupedParameterType(client, operation, operation.parametersCookie)};\n};`
}

/**
 * Response transformer name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string | undefined` result.
 */
const responseTransformerName = (
  client: Client,
  operation: Operation,
): string | undefined => {
  if (!hasSuccessResponse(operation)) {
    return undefined
  }

  const responseName = responseTypeName(client, operation)
  const transformer = setUniqueTypeName({
    client,
    meta: {
      $ref: `transformers/${responseName}`,
      name: responseName,
    },
    nameTransformer: operationResponseTransformerTypeName,
  }).name

  return transformer || undefined
}

/**
 * Operation imports for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string[]` result.
 */
const operationImports = (client: Client, operation: Operation): string[] => {
  const imports = new Set<string>()

  if (operation.parameters.length) {
    imports.add(dataTypeName(client, operation))
  }
  if (hasSuccessResponse(operation)) {
    imports.add(responseTypeName(client, operation))
  }

  return [...imports]
}

/**
 * Operation local alias imports for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string[]` result.
 */
const operationLocalAliasImports = (
  client: Client,
  operation: Operation,
): string[] => [
  inputTypeName(client, operation),
  schemaResponseTypeName(client, operation),
]

/**
 * Operation type models for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `Model[]` result.
 */
const operationTypeModels = (operation: Operation): Model[] => [
  ...operation.parameters,
  ...operation.responses,
]

/**
 * Operation data model for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `Model` result.
 */
const operationDataModel = (operation: Operation): Model => ({
  ...emptyModel,
  isRequired: true,
  properties: sortByName([...operation.parameters]),
})

/**
 * Operation response model for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `Model` result.
 */
const operationResponseModel = (operation: Operation): Model => {
  /**
   * Success responses for SDK generation.
   */
  const successResponses = operation.responses.filter((response) =>
    response.responseTypes.includes('success'),
  )

  return successResponses.length
    ? {
        ...emptyModel,
        export: 'any-of',
        isRequired: true,
        properties: successResponses,
      }
    : {
        ...emptyModel,
        base: 'void',
        isRequired: true,
        type: 'void',
      }
}

/**
 * Operation error model for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `Model` result.
 */
const operationErrorModel = (operation: Operation): Model => {
  /**
   * Error responses for SDK generation.
   */
  const errorResponses = operation.responses.filter((response) =>
    response.responseTypes.includes('error'),
  )

  return errorResponses.length
    ? {
        ...emptyModel,
        isRequired: true,
        properties: errorResponses.map((response) => ({
          ...response,
          isRequired: true,
          name: String(response.code),
        })),
      }
    : {
        ...emptyModel,
        base: 'unknown',
        isRequired: true,
        type: 'unknown',
      }
}

/**
 * Operation type alias nodes for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `Node[]` result.
 */
const operationTypeAliasNodes = (
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'debug' | 'types'>,
  operation: Operation,
): Node[] => {
  const nodes: Node[] = []

  /**
   * On node for SDK generation.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  const onNode = (node: Node) => {
    nodes.push(node)
  }

  if (operation.parameters.length) {
    generateType({
      client,
      meta: operationTypeMeta(operation),
      nameTransformer: operationDataTypeName,
      onNode,
      type: toType(operationDataModel(operation), {
        ...config,
        sdkClient: client,
      }),
    })
  }

  generateType({
    client,
    meta: operationTypeMeta(operation),
    nameTransformer: operationResponseTypeName,
    onNode,
    type: toType(operationResponseModel(operation), {
      ...config,
      sdkClient: client,
    }),
  })
  generateType({
    client,
    meta: operationTypeMeta(operation),
    nameTransformer: operationErrorTypeName,
    onNode,
    type: toType(operationErrorModel(operation), {
      ...config,
      sdkClient: client,
    }),
  })

  return nodes
}

/**
 * Object key for SDK generation.
 * @param key - Identity used for lookup, matching or stable indexing.
 * @returns The `string` result.
 */
const objectKey = (key: string): string =>
  /^[A-Za-z_$][\w$]*$/.test(key) ? key : quote(key)

/**
 * Object binding for SDK generation.
 * @param key - Identity used for lookup, matching or stable indexing.
 * @param alias - Local alias used for an emitted import or type reference.
 * @returns The `string` result.
 */
const objectBinding = (key: string, alias: string): string =>
  /^[A-Za-z_$][\w$]*$/.test(key)
    ? `${key}: ${alias}`
    : `${quote(key)}: ${alias}`

/**
 * Parameter object lines for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string[]` result.
 */
const parameterObjectLines = ({
  parameters,
}: {
  /**
   * Parameters retained by the SDK generation contract.
   */
  parameters: readonly OperationParameter[]
}): string[] =>
  parameters.map((parameter) => {
    const value = `data.${operationInputKey(parameter)}`
    return `${objectKey(parameter.prop)}: ${value},`
  })

/**
 * Request cookies for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string | undefined` result.
 */
const requestCookies = (operation: Operation): string | undefined => {
  if (!operation.parametersCookie.length) {
    return undefined
  }

  const lines = parameterObjectLines({
    parameters: operation.parametersCookie,
  })
  return ['cookies: {', ...lines.map((line) => `  ${line}`), '},'].join('\n')
}

/**
 * Request headers for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string | undefined` result.
 */
const requestHeaders = (operation: Operation): string | undefined => {
  const headers = operation.parametersHeader
  if (!headers.length) {
    return 'headers: options.headers,'
  }

  const lines = parameterObjectLines({
    parameters: headers,
  })
  return [
    'headers: {',
    '  ...options.headers,',
    ...lines.map((line) => `  ${line}`),
    '},',
  ].join('\n')
}

/**
 * Request body for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string | undefined` result.
 */
const requestBody = (
  operation: Operation,
  openApi: OpenApi,
): string | undefined => {
  if (!operation.parametersBody) {
    return undefined
  }

  const value = `data.${operationInputKey(operation.parametersBody)}`
  const mediaType = operation.parametersBody.mediaType
    ?.split(';')[0]
    ?.trim()
    .toLowerCase()
  if (mediaType === 'application/octet-stream')
    return `body: ${value} ? this.decodeBinaryBytes(${value}.base64) : undefined,`
  if (mediaType === 'multipart/form-data') {
    const document = openApi as unknown as JsonObject
    const pathItem = (document.paths as JsonObject | undefined)?.[
      operation.path
    ] as JsonObject | undefined
    const definition = pathItem?.[operation.method.toLowerCase()] as
      | JsonObject
      | undefined
    const body = definition?.requestBody as JsonObject | undefined
    const content = body?.content as JsonObject | undefined
    const media = content?.['multipart/form-data'] as JsonObject | undefined
    const schema = media?.schema as JsonObject | undefined

    /**
     * Fields for SDK generation.
     */
    const fields = Object.entries((schema?.properties ?? {}) as JsonObject)
      .filter(([, field]) =>
        Boolean((field as JsonObject)?.['x-specemit-binary']),
      )
      .map(([name]) => name)
    if (fields.length)
      return `body: ${value} ? { ...${value}, ${fields
        .map(
          (name) =>
            `${objectKey(name)}: ${value}[${quote(name)}] ? this.decodeBinaryFile(${value}[${quote(name)}]) : undefined`,
        )
        .join(', ')} } : undefined,`
  }
  return `body: ${value},`
}

/**
 * Raw operation for SDK generation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `JsonObject` result.
 */
const rawOperation = (openApi: OpenApi, operation: Operation): JsonObject => {
  const document = openApi as unknown as JsonObject
  const pathItem = (document.paths as JsonObject | undefined)?.[
    operation.path
  ] as JsonObject | undefined
  return (pathItem?.[operation.method.toLowerCase()] ?? {}) as JsonObject
}

/**
 * Raw parameter for SDK generation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `JsonObject | undefined` result.
 */
const rawParameter = (
  openApi: OpenApi,
  operation: Operation,
  parameter: OperationParameter,
): JsonObject | undefined => {
  const document = openApi as unknown as JsonObject
  const pathItem = (document.paths as JsonObject | undefined)?.[
    operation.path
  ] as JsonObject | undefined
  const candidates = [
    ...((pathItem?.parameters ?? []) as JsonObject[]),
    ...((rawOperation(openApi, operation).parameters ?? []) as JsonObject[]),
  ]
  return candidates.find(
    (value) => value.name === parameter.name && value.in === parameter.in,
  )
}

/**
 * Request type for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string | undefined` result.
 */
const requestType = (operation: Operation): string | undefined => {
  const rawMediaType = operation.parametersBody?.mediaType
  const mediaType = rawMediaType?.split(';')[0]?.trim().toLowerCase()
  if (
    !mediaType ||
    mediaType === 'application/json' ||
    mediaType === 'text/json' ||
    mediaType.endsWith('+json')
  ) {
    return undefined
  }

  /**
   * Request content type for SDK generation.
   * @param defaultMediaType - Content type used when the source does not declare one.
   * @returns The `string` result.
   */
  const requestContentType = (defaultMediaType: string): string =>
    rawMediaType && mediaType !== defaultMediaType
      ? `\n_requestContentType: ${quote(rawMediaType)},`
      : ''

  switch (mediaType) {
    case 'multipart/form-data':
      return "requestType: 'form-data',"
    case 'application/x-www-form-urlencoded':
      return `requestType: 'form-url-encoded',${requestContentType(
        'application/x-www-form-urlencoded',
      )}`
    case 'text/plain':
      return `requestType: 'text',${requestContentType('text/plain')}`
    case 'application/octet-stream':
      return `requestType: 'binary',${requestContentType(
        'application/octet-stream',
      )}`
    default:
      return mediaType.startsWith('text/') ||
        mediaType.includes('text') ||
        mediaType.endsWith('+xml') ||
        mediaType === 'application/xml'
        ? `requestType: 'text',${requestContentType('text/plain')}`
        : `requestType: 'binary',${requestContentType(
            'application/octet-stream',
          )}`
  }
}

/**
 * Request form data for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string | undefined` result.
 */
const requestFormData = (operation: Operation): string | undefined => {
  if (!operation.parametersForm.length) {
    return undefined
  }

  const lines = parameterObjectLines({ parameters: operation.parametersForm })
  return ['formData: {', ...lines.map((line) => `  ${line}`), '},'].join('\n')
}

/**
 * Request query for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string | undefined` result.
 */
const requestQuery = (
  operation: Operation,
  openApi: OpenApi,
): string | undefined => {
  if (!operation.parametersQuery.length) {
    return undefined
  }

  /**
   * Lines for SDK generation.
   */
  const lines = operation.parametersQuery.map((parameter) => {
    const metadata = rawParameter(openApi, operation, parameter)
    const style = String(metadata?.style ?? 'form')
    const explode = metadata?.explode ?? style === 'form'
    return `${objectKey(parameter.prop)}: this.serializeQueryParam(data.${operationInputKey(parameter)}, ${quote(style)}, ${String(explode)}),`
  })
  return ['query: {', ...lines.map((line) => `  ${line}`), '},'].join('\n')
}

/**
 * Escape template text for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const escapeTemplateText = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')

/**
 * Path template literal for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
const pathTemplateLiteral = ({
  parameters,
  path,
  valueForParameter,
}: {
  /**
   * Parameters retained by the SDK generation contract.
   */
  parameters: readonly OperationParameter[]

  /**
   * Path retained by the SDK generation contract.
   */
  path: string

  /**
   * Value for parameter for SDK generation.
   * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
   * @returns The `string` result.
   */
  valueForParameter: (parameter: OperationParameter) => string
}): string => {
  const parametersByProp = new Map(
    parameters.map((parameter) => [parameter.prop, parameter]),
  )
  const placeholder = /{([^}]+)}/g
  let cursor = 0
  let hasPathParameter = false
  let result = ''

  for (const match of path.matchAll(placeholder)) {
    const [raw, name] = match
    const index = match.index ?? 0
    const parameter = name ? parametersByProp.get(name) : undefined

    result += escapeTemplateText(path.slice(cursor, index))
    result += parameter
      ? `\${${valueForParameter(parameter)}}`
      : escapeTemplateText(raw)
    hasPathParameter = hasPathParameter || Boolean(parameter)
    cursor = index + raw.length
  }

  result += escapeTemplateText(path.slice(cursor))

  return hasPathParameter ? `\`${result}\`` : path
}

/**
 * Operation url for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string` result.
 */
const operationUrl = (operation: Operation, openApi: OpenApi): string => {
  const path = pathTemplateLiteral({
    parameters: operation.parametersPath,
    path: operation.path,
    /**
     * Value for parameter for SDK generation.
     * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
     * @returns The `string` result.
     */
    valueForParameter: (parameter) => {
      const metadata = rawParameter(openApi, operation, parameter)
      return `this.serializePathParam(${quote(parameter.prop)}, data.${operationInputKey(parameter)}, ${quote(String(metadata?.style ?? 'simple'))}, ${String(metadata?.explode === true)})`
    },
  })
  const document = openApi as unknown as JsonObject
  const pathItem = (document.paths as JsonObject | undefined)?.[
    operation.path
  ] as JsonObject | undefined
  const definition = pathItem?.[operation.method.toLowerCase()] as
    | JsonObject
    | undefined
  const server = (
    (definition?.servers ?? pathItem?.servers) as JsonObject[] | undefined
  )?.[0]
  if (typeof server?.url !== 'string')
    return path.startsWith('`') ? path : quote(path)
  const documentServer = (document.servers as JsonObject[] | undefined)?.[0]
  if (server.url === documentServer?.url)
    return path.startsWith('`') ? path : quote(path)

  /**
   * Defaults for SDK generation.
   */
  const defaults = Object.fromEntries(
    Object.entries((server.variables ?? {}) as JsonObject).map(
      ([name, variable]) => [
        name,
        String((variable as JsonObject).default ?? ''),
      ],
    ),
  )
  return `this.resolveServerUrl(${quote(server.url)}, ${JSON.stringify(defaults)}) + ${path.startsWith('`') ? path : quote(path)}`
}

/**
 * Method parameters for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string[]` result.
 */
const methodParameters = (client: Client, operation: Operation): string[] => {
  return [
    `input: ${inputTypeName(client, operation)}${operation.parameters.some((parameter) => parameter.isRequired) ? '' : ' = {}'}`,
    'options: RequestOptions = {}',
  ]
}

/**
 * Indent for SDK generation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @param spaces - Spaces supplied to this operation under its declared contract.
 * @returns The `string` result.
 */
const indent = (content: string, spaces: number): string => {
  const prefix = ' '.repeat(spaces)
  return content
    .split('\n')
    .map((line) => (line ? `${prefix}${line}` : line))
    .join('\n')
}

/**
 * Operation comment for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
const operationComment = (
  operation: Operation,
  openApi: OpenApi,
  config: Pick<SdkRenderOptions, 'name' | 'output'>,
): string => {
  const parameterLines = [
    ' * @param input Validated operation input.',
    ' * @param options Per-request headers, cancellation signal and response validation mode.',
  ]

  /**
   * Lines for SDK generation.
   */
  const lines = [
    '/**',
    operation.deprecated ? ' * @deprecated' : undefined,
    operation.summary ? ` * ${escapeComment(operation.summary)}` : undefined,
    operation.description
      ? ` * ${escapeComment(operation.description)}`
      : undefined,
    ...parameterLines,
    ...createOperationExampleComment({ config, openApi, operation }).map(
      (line) => ` * ${line}`,
    ),
    ' */',
  ].filter((line): line is string => Boolean(line))

  return lines.join('\n')
}

/**
 * Operation method for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param schemaRegistry - Invocation-owned schema definitions indexed by emitted identity.
 * @returns The `string` result.
 */
const operationMethod = (
  client: Client,
  operation: Operation,
  openApi: OpenApi,
  config: Pick<SdkRenderOptions, 'name' | 'output'>,
  schemaRegistry: string,
): string => {
  /**
   * Option lines for SDK generation.
   */
  const optionLines = [
    requestCookies(operation),
    requestQuery(operation, openApi),
    requestHeaders(operation),
    requestBody(operation, openApi),
    requestFormData(operation),
    requestType(operation),
    'signal: options.signal,',
    operation.responseHeader
      ? `responseHeader: ${quote(operation.responseHeader)},`
      : undefined,
  ].filter((line): line is string => Boolean(line))

  return [
    operationComment(operation, openApi, config),
    `async ${operation.name}(${methodParameters(client, operation).join(', ')}): Promise<${schemaResponseTypeName(client, operation)}> {`,
    `  ${operation.parameters.length ? 'const data = ' : ''}${schemaRegistry}.${operation.name}.input.parse(input);\n`,
    `  const response = await this.${operation.method.toLowerCase()}(${operationUrl(operation, openApi)}, {`,
    indent(optionLines.join('\n'), 4),
    '  });\n',
    responseValidationReturn(schemaRegistry, operation.name),
    '}',
  ]
    .filter((line): line is string => Boolean(line))
    .join('\n')
}

/**
 * Build groups for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `Map<string, NamespaceGroup>` result.
 */
const buildGroups = (
  client: Client,
  config: Pick<SdkRenderOptions, 'services'>,
): Map<string, NamespaceGroup> => {
  const namespaces = new Map<string, NamespaceGroup>()
  const serviceFilter = config.services.filter
    ? new RegExp(config.services.filter)
    : undefined

  client.services.forEach((service) => {
    service.operations.forEach((operation) => {
      if (!config.services.export) {
        return
      }
      if (
        serviceFilter &&
        !serviceFilter.test(`${operation.method} ${operation.path}`)
      ) {
        return
      }

      const namespaceName = getOperationNamespaceName(operation)
      const resourceName = getOperationResourceName(operation)
      const namespaceKey = toSdkFileSegment(namespaceName, 'api')
      const resourceKey = toSdkFileSegment(resourceName, 'default')
      const namespace = namespaces.get(namespaceKey) ?? {
        className: toPascalIdentifier(namespaceName, 'Api'),
        fileSegment: namespaceKey,
        namespaceName,
        propertyName: toIdentifier(namespaceName, 'api'),
        resources: new Map<string, ResourceGroup>(),
      }

      const resource = namespace.resources.get(resourceKey) ?? {
        className: `${toPascalIdentifier(resourceName, 'Default')}Resource`,
        fileSegment: resourceKey,
        operations: [],
        propertyName: toIdentifier(resourceName, 'default'),
        resourceName,
      }

      resource.operations.push({ operation, service })
      namespace.resources.set(resourceKey, resource)
      namespaces.set(namespaceKey, namespace)
    })
  })

  for (const namespace of namespaces.values()) {
    const resources = [...namespace.resources.values()]

    /**
     * Direct for SDK generation.
     */
    const direct = resources.find(
      (resource) => resource.propertyName === namespace.propertyName,
    )
    if (direct && resources.length === 1) direct.className = namespace.className
  }

  return namespaces
}

/**
 * Default base url for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
const defaultBaseUrl = (
  client: Client,
  config: Pick<SdkRenderOptions, 'base'>,
): string => {
  return config.base !== undefined ? config.base : client.server || ''
}

/**
 * Build client artifact while retaining the SDK generation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createClientArtifact = (
  openApi: OpenApi,
  client: Client,
  config: SdkRenderOptions,
): GeneratedSdkArtifactInput => {
  const isAxiosClient = config.client.name === 'axios'
  const isAngularClient = config.client.name === 'angular'
  const isNodeClient = config.client.name === 'node'
  // The facade remains Promise-based for every transport. Angular's actual
  // HttpClient owns the observable; cancelling the facade unsubscribes it.
  const angularHttpImport = isAngularClient
    ? "\nimport type { HttpClient } from '@angular/common/http';"
    : ''
  const angularConfigProperty = isAngularClient
    ? '  /** Angular HTTP capability supplied by the consuming application. */\n  httpClient: HttpClient;\n'
    : ''
  const angularHttpField = isAngularClient
    ? '  private http: HttpClient;\n'
    : ''
  const angularHttpAssignment = isAngularClient
    ? '    this.http = config.httpClient;\n'
    : ''
  const angularDestructure = isAngularClient ? 'httpClient, ' : ''
  const angularSetConfig = isAngularClient
    ? '    if (httpClient !== undefined) this.http = httpClient;\n'
    : ''
  const angularRequest = isAngularClient
    ? `new CancelablePromise<T>((resolve, reject, onCancel) => {
      const subscription = request<T>(this.config, this.http, options).subscribe({
        next: resolve,
        error: reject,
        complete: () => {
          if (!onCancel.isResolved && !onCancel.isRejected && !onCancel.isCancelled)
            reject(new FetchError('Request completed without a response'));
        },
      });
      onCancel(() => subscription.unsubscribe());
    })`
    : 'request<T>(this.config, options)'
  const hasRequestInterceptors = config.client.name !== 'angular'
  const axiosImport = isAxiosClient
    ? "\nimport type { AxiosRequestConfig } from 'axios';"
    : ''
  const axiosTypeExport = isAxiosClient
    ? '\nexport type AxiosOptions = AxiosRequestConfig;\n'
    : '\n'
  const axiosConfigProperty = isAxiosClient
    ? '  axiosOptions?: AxiosOptions;\n'
    : ''
  const axiosDestructure = isAxiosClient ? 'axiosOptions, ' : ''
  const axiosSetConfig = isAxiosClient
    ? `    if (axiosOptions !== undefined) {
      this.config.AXIOS_OPTIONS = {
        ...(this.config.AXIOS_OPTIONS ?? {}),
        ...axiosOptions,
      };
    }
`
    : ''
  const axiosMethods = isAxiosClient
    ? `
  setAxiosOptions(options: AxiosOptions): AxiosOptions {
    this.config.AXIOS_OPTIONS = {
      ...(this.config.AXIOS_OPTIONS ?? {}),
      ...options,
    };
    return this.config.AXIOS_OPTIONS;
  }

  getAxiosOptions(): OpenAPIConfig['AXIOS_OPTIONS'] {
    return this.config.AXIOS_OPTIONS;
  }
`
    : ''
  const beforeInterceptorType = hasRequestInterceptors
    ? "  before: OpenAPIConfig['interceptors']['request'];\n"
    : ''
  const beforeInterceptorAssignment = hasRequestInterceptors
    ? '      before: this.config.interceptors.request,\n'
    : ''
  const verbMethods = httpVerbMethods
    .map(
      (method) => `
  ${method}<T = unknown>(url: string, init: RequestArgs<T> = {}): CancelablePromise<T> {
    return this.fetch<T>(url, { ...init, method: ${quote(method.toUpperCase())} });
  }`,
    )
    .join('\n')

  return {
    content: `import type { ApiRequestOptions } from './core/ApiRequestOptions';
import ${isAngularClient ? '' : 'type '}{ CancelablePromise } from './core/CancelablePromise';
import { Interceptors, OpenAPI, type OpenAPIConfigInput, type OpenAPIConfig } from './core/OpenAPI';
import { request } from './core/request';
${axiosImport}${angularHttpImport}
export { ApiError } from './core/ApiError';
export type { ApiResult } from './core/ApiResult';

export class FetchError extends Error {
  constructor(
    message: string,
    public readonly statusText?: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

export type ClientHeaders = Record<string, string | number | boolean | null | undefined>;

export type Logger = {
  debug: (...messages: unknown[]) => void;
  error: (...messages: unknown[]) => void;
  info: (...messages: unknown[]) => void;
  warn: (...messages: unknown[]) => void;
};

${responseValidationClientSource}${axiosTypeExport}

export type RequestArgs<T = unknown> = Partial<Omit<ApiRequestOptions<T>, 'url' | 'method' | 'resourceAuthHeaders' | 'resourceHeaders'>>;

export type RequestOptions = Pick<RequestArgs, 'headers' | 'signal'> & {
  /** Overrides the client's response validation mode for this call. */
  validateResponses?: ResponseValidationMode;
};

export type FetchArgs<T = unknown> = RequestArgs<T> & {
  method?: ApiRequestOptions<T>['method'];
};

export type FetchInput<T = unknown> = string | ApiRequestOptions<T>;

export type Config = OpenAPIConfigInput & {
  authHeaders?: ClientHeaders;
  baseUrl?: string;
  debug?: boolean;
  fetch?: ${isNodeClient ? "OpenAPIConfig['FETCH']" : 'typeof globalThis.fetch'};
  globalHeaders?: ClientHeaders;
  globalQuery?: Record<string, string>;
  logger?: Logger;
  serverVariables?: Record<string, string>;
  timeoutMs?: number;
  /** What to do when a response does not match its schema; defaults to 'throw'. */
  validateResponses?: ResponseValidationMode;
${axiosConfigProperty}${angularConfigProperty}};

export type ClientInterceptors = {
${beforeInterceptorType}  after: OpenAPIConfig['interceptors']['response'];
};

const createInterceptors = (
  interceptors: OpenAPIConfigInput['interceptors'] = {},
): OpenAPIConfig['interceptors'] => {
  const defaults = Object.fromEntries(
    Object.keys(OpenAPI.interceptors).map((key) => [key, new Interceptors()]),
  ) as OpenAPIConfig['interceptors'];

  return {
    ...defaults,
    ...interceptors,
  };
};

const noopLogger: Logger = {
  debug: () => undefined,
  error: () => undefined,
  info: () => undefined,
  warn: () => undefined,
};

const defaultLogger: Logger =
  typeof console === 'undefined'
    ? noopLogger
    : {
        debug: (...messages) => console.debug(...messages),
        error: (...messages) => console.error(...messages),
        info: (...messages) => console.info(...messages),
        warn: (...messages) => console.warn(...messages),
      };

const createLogger = (logger: Logger = defaultLogger, debug = false): Logger => ({
  ...logger,
  debug: debug ? logger.debug : noopLogger.debug,
});

/** Merges headers case-insensitively; nullish values remove existing headers. */
const mergeHeaders = (...sources: Array<ClientHeaders | undefined>): ClientHeaders => {
  const headers = new Map<string, { key: string; value: string }>();

  sources.forEach((source) => {
    Object.entries(source ?? {}).forEach(([key, value]) => {
      const normalizedKey = key.toLowerCase();
      if (value === null || value === undefined) {
        headers.delete(normalizedKey);
        return;
      }

      headers.set(normalizedKey, {
        key,
        value: String(value),
      });
    });
  });

  return Object.fromEntries(
    [...headers.values()].map(({ key, value }) => [key, value]),
  );
};

/** Configurable HTTP client shared by all generated resources. */
export class Client {
  public readonly config: OpenAPIConfig;
  public baseUrl?: string;
  public serverVariables: Record<string, string> = {};
  public logger: Logger;
  public validateResponses: ResponseValidationMode = 'throw';
  public readonly interceptors: ClientInterceptors;

  private debug: boolean;
  private rawLogger: Logger;
${angularHttpField}
  constructor(config: Config${isAngularClient ? '' : ' = {}'}) {
${angularHttpAssignment}    this.rawLogger = config.logger ?? defaultLogger;
    this.debug = Boolean(config.debug);
    this.logger = createLogger(this.rawLogger, this.debug);
    this.config = {
      ...OpenAPI,
      BASE: ${quote(defaultBaseUrl(client, config))},
      VERSION: ${quote(client.version || openApi.info.version || '')},
      interceptors: createInterceptors(),
    };
    this.interceptors = {
${beforeInterceptorAssignment}      after: this.config.interceptors.response,
    };
    this.setConfig(config);
  }

  setConfig(config: ${isAngularClient ? 'Partial<Config>' : 'Config'} = {}): OpenAPIConfig {
    const { authHeaders, baseUrl, debug, fetch, globalHeaders, globalQuery, interceptors, ${angularDestructure}${axiosDestructure}logger, serverVariables, timeoutMs, validateResponses, ...openApiConfig } = config;

${angularSetConfig}    if (logger !== undefined) {
      this.rawLogger = logger;
    }
    if (debug !== undefined) {
      this.debug = debug;
    }
    if (logger !== undefined || debug !== undefined) {
      this.logger = createLogger(this.rawLogger, this.debug);
    }
    if (validateResponses !== undefined) {
      this.validateResponses = validateResponses;
    }

    Object.assign(this.config, openApiConfig);

    if (authHeaders !== undefined) {
      this.config.AUTH_HEADERS = mergeHeaders(authHeaders) as OpenAPIConfig['AUTH_HEADERS'];
    } else if (
      openApiConfig.AUTH_HEADERS !== undefined &&
      typeof openApiConfig.AUTH_HEADERS !== 'function'
    ) {
      this.config.AUTH_HEADERS = mergeHeaders(openApiConfig.AUTH_HEADERS as ClientHeaders) as OpenAPIConfig['AUTH_HEADERS'];
    }
    if (baseUrl !== undefined) {
      this.baseUrl = baseUrl;
      this.config.BASE = baseUrl;
    }
    if (serverVariables !== undefined) {
      this.serverVariables = { ...serverVariables };
    }
    if (timeoutMs !== undefined) {
      this.config.TIMEOUT = timeoutMs;
    }
    if (fetch !== undefined) {
      this.config.FETCH = fetch;
    }
    if (globalHeaders !== undefined) {
      this.config.HEADERS = mergeHeaders(globalHeaders) as OpenAPIConfig['HEADERS'];
    } else if (
      openApiConfig.HEADERS !== undefined &&
      typeof openApiConfig.HEADERS !== 'function'
    ) {
      this.config.HEADERS = mergeHeaders(openApiConfig.HEADERS as ClientHeaders) as OpenAPIConfig['HEADERS'];
    }
    if (globalQuery !== undefined) {
      this.config.QUERY = globalQuery;
    }
${axiosSetConfig}    if (interceptors) {
      Object.assign(this.config.interceptors, interceptors);
    }

    return this.getConfig();
  }

  getConfig(): OpenAPIConfig {
    return {
      ...this.config,
      interceptors: this.config.interceptors,
    };
  }

  setHeaders(headers: ClientHeaders): ClientHeaders {
    const currentHeaders =
      typeof this.config.HEADERS === 'function'
        ? {}
        : (this.config.HEADERS ?? {}) as ClientHeaders;
    const nextHeaders = mergeHeaders(currentHeaders, headers);
    this.config.HEADERS = nextHeaders as OpenAPIConfig['HEADERS'];
    return nextHeaders;
  }

  getHeaders(): OpenAPIConfig['HEADERS'] {
    return this.config.HEADERS;
  }

  setAuthHeaders(headers: ClientHeaders): ClientHeaders {
    const currentHeaders =
      typeof this.config.AUTH_HEADERS === 'function'
        ? {}
        : (this.config.AUTH_HEADERS ?? {}) as ClientHeaders;
    const nextHeaders = mergeHeaders(currentHeaders, headers);
    this.config.AUTH_HEADERS = nextHeaders as OpenAPIConfig['AUTH_HEADERS'];
    return nextHeaders;
  }

  getAuthHeaders(): OpenAPIConfig['AUTH_HEADERS'] {
    return this.config.AUTH_HEADERS;
  }

  clearAuthHeaders(): void {
    this.config.AUTH_HEADERS = undefined;
  }

  enableLogs(): void {
    this.setConfig({ debug: true });
  }

  disableLogs(): void {
    this.setConfig({ debug: false });
  }
${axiosMethods}
${verbMethods}

  fetch<T = unknown>(input: FetchInput<T>, init: FetchArgs<T> = {}): CancelablePromise<T> {
    const options: ApiRequestOptions<T> =
      typeof input === 'string'
        ? {
            ...init,
            method: init.method ?? 'GET',
            url: input,
          }
        : input;

    return ${angularRequest};
  }
}
`,
    kind: 'source',
    path: 'client.ts',
  }
}

/**
 * Build readme artifact while retaining the SDK generation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createReadmeArtifact = (
  openApi: OpenApi,
  client: Client,
  config: SdkRenderOptions,
): GeneratedSdkArtifactInput => {
  const sdkClassName = getSdkClassName({
    configuredName: config.name,
    outputPath: config.output.path,
    title: openApi.info.title,
  })
  const isAxiosClient = config.client.name === 'axios'
  const axiosTypeExport = isAxiosClient ? 'AxiosOptions, ' : ''
  const angularSetup =
    config.client.name === 'angular'
      ? [
          "import { inject } from '@angular/core';",
          "import { HttpClient } from '@angular/common/http';",
          '',
          '// Run inside an Angular injection context configured with provideHttpClient().',
          'const httpClient = inject(HttpClient);',
          '',
        ]
      : []
  const globalRequirements = collectSecurityRequirements(openApi)
  const operationRequirements =
    client.services
      .flatMap((service) => service.operations)
      .map((operation) => collectSecurityRequirements(openApi, operation))
      .find((requirements) => requirements.length > 0) ?? []
  const requirements = globalRequirements.length
    ? globalRequirements
    : operationRequirements
  const configExample = {
    baseUrl: defaultBaseUrl(client, config) || 'https://api.example.com',
    ...(requirements.length
      ? {
          authHeaders: {
            Authorization: 'Bearer YOUR_BEARER_TOKEN',
          },
        }
      : {}),
    globalHeaders: {
      'X-Request-ID': 'req_123',
    },
    WITH_CREDENTIALS: true,
    CREDENTIALS: 'include',
  }
  const securityLines = requirements.length
    ? requirements.map(
        (requirement, index) =>
          `- ${requirements.length > 1 ? `Option ${index + 1}: ` : ''}${requirement.schemes
            .map(formatSecurityUsage)
            .join(' + ')}`,
      )
    : ['- This OpenAPI document does not declare security requirements.']
  const axiosReadmeLines =
    config.client.name === 'axios'
      ? [
          '',
          '```ts',
          'sdk.client.setAxiosOptions({',
          '  timeout: 10000,',
          '  withCredentials: true,',
          '});',
          '```',
          '',
          '- Axios options are merged before generated request values. Use them for defaults such as `timeout`, `adapter`, and `withCredentials`.',
        ]
      : []
  // Examples use a call this client really exposes, not a fixed sample path.
  const example = chooseOperationExampleCall(
    openApi,
    [...buildGroups(client, config).values()]
      .sort((left, right) => left.fileSegment.localeCompare(right.fileSegment))
      .flatMap((namespace) => [...namespace.resources.values()])
      .flatMap((group) => group.operations.map(({ operation }) => operation)),
    config,
  )
  const usesResource = example !== fallbackSdkExampleCall
  const resource = example.resourcePath

  return {
    content: [
      `# ${sdkClassName} SDK`,
      '',
      '## Authentication',
      '',
      'Configure auth headers once on the SDK. Generated methods send them as plain headers on every request.',
      '',
      ...securityLines,
      '',
      '```ts',
      `import { ${sdkClassName} } from './index';`,
      '',
      ...angularSetup,
      `const sdk = new ${sdkClassName}(${config.client.name === 'angular' ? `{ httpClient, ...${toTypeScriptLiteral(configExample)} }` : toTypeScriptLiteral(configExample)});`,
      "const token = 'YOUR_BEARER_TOKEN';",
      "const apiKey = 'YOUR_API_KEY';",
      'sdk.client.setAuthHeaders({ Authorization: `Bearer ${token}` });',
      '```',
      '',
      '- `authHeaders` and `setAuthHeaders` are plain request headers. Public and secured endpoints both receive them.',
      '- Use `authHeaders`, `setAuthHeaders`, resource auth headers, or per-call `headers` to send authentication values as plain headers.',
      '',
      '## Headers And Cookies',
      '',
      '```ts',
      "sdk.client.setHeaders({ 'X-Tenant-ID': 'tenant_456' });",
      "sdk.client.setHeaders({ 'X-Debug-Mode': null });",
      '```',
      '',
      '- `setHeaders` and `globalHeaders` send headers with every request. The legacy `HEADERS` resolver is still supported by the generated core client.',
      '- Generated resource methods accept a `headers` argument for per-call headers. Pass `null` or `undefined` for a header to remove it from the final request. Header updates are merged case-insensitively where the runtime supports it.',
      '- Explicit cookie parameters are passed through `options.cookies` or raw client/resource request helpers.',
      '- HttpOnly session cookies from Better Auth, NextAuth, and similar packages cannot be read by the SDK. Enable credentials so the browser attaches them to requests.',
      "- Fetch clients use `WITH_CREDENTIALS: true` and usually `CREDENTIALS: 'include'` or `CREDENTIALS: 'same-origin'`.",
      '',
      '```ts',
      "await sdk.client.get('/resource', {",
      "  headers: { 'X-Request-ID': 'req_123' },",
      '  query: { page: 1 },',
      "  cookies: { session_id: 'SESSION_ID' },",
      '});',
      '```',
      '',
      '## Resource Client Controls',
      '',
      'Every generated resource extends the shared `Resource` base. Resource headers override client headers for calls made through that resource.',
      '',
      '```ts',
      `${resource}.setAuthHeaders({ 'X-API-Key': apiKey });`,
      `${resource}.setHeaders({ 'X-Request-ID': 'req_123' });`,
      ...(usesResource ? [`${resource}.setQuery({ api_key: apiKey });`] : []),
      `${resource}.enableLogs();`,
      `${resource}.interceptors.before.use((request) => request);`,
      ...(usesResource
        ? [
            sdkExampleWithOptions(
              example,
              "{ headers: { 'X-Request-ID': 'req_456' } }",
            ),
          ]
        : sdkExampleLines(example, '')),
      '```',
      '',
      'Resource auth headers and query values apply to calls made through that resource. Per-call values win over resource and client defaults.',
      '',
      '## Interceptors And Logging',
      '',
      '```ts',
      'sdk.client.interceptors.before.use((request) => ({',
      '  ...request,',
      "  headers: { ...request.headers, 'X-Request-ID': crypto.randomUUID() },",
      '}));',
      '',
      'sdk.client.interceptors.after.use((response) => {',
      "  sdk.client.logger.debug('SDK response received', response);",
      '  return response;',
      '});',
      '```',
      '',
      '`logger` accepts `debug`, `info`, `warn`, and `error`. Debug logs are silenced unless the client is created or updated with `debug: true`.',
      ...axiosReadmeLines,
      '',
      '## Response And Error Format',
      '',
      'By default, generated methods resolve with the response body typed from the OpenAPI success response.',
      '',
      '```ts',
      ...sdkExampleLines(example, 'result'),
      '```',
      '',
      "When the generator is configured with `services.response: 'response'`, generated methods resolve an `ApiResult<T>` object with `url`, `ok`, `status`, `statusText`, and `body`.",
      '',
      '```ts',
      ...sdkExampleLines(example, 'response'),
      'if (response.ok) {',
      '  console.log(response.status, response.body);',
      '}',
      '```',
      '',
      'Non-success responses throw `ApiError` using the actual HTTP response status, status text, and body, plus the request options that produced the response.',
      '',
      '```ts',
      'try {',
      ...sdkExampleLines(example, '', 2),
      '} catch (error) {',
      '  if (error instanceof ApiError) {',
      '    console.error(error.status, error.body);',
      '  }',
      '}',
      '```',
      '',
      ...responseValidationReadmeLines(
        '## Response Validation',
        sdkClassName,
        example,
      ),
    ].join('\n'),
    kind: 'source',
    path: 'README.md',
  }
}

/**
 * Build resource base artifact while retaining the SDK generation conventions.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createResourceBaseArtifact = (
  config: Pick<SdkRenderOptions, 'client'>,
): GeneratedSdkArtifactInput => {
  const isAxiosClient = config.client.name === 'axios'
  const axiosTypeImport = isAxiosClient ? 'AxiosOptions, ' : ''
  const axiosMethods = isAxiosClient
    ? `
  setAxiosOptions(options: AxiosOptions): ReturnType<Client['setAxiosOptions']> {
    return this.client.setAxiosOptions(options);
  }

  getAxiosOptions(): ReturnType<Client['getAxiosOptions']> {
    return this.client.getAxiosOptions();
  }
`
    : ''
  const verbMethods = httpVerbMethods
    .map(
      (method) => `
  ${method}<T = unknown>(
    url: string,
    init?: RequestArgs<T>,
  ): CancelablePromise<T> {
    return this.client.${method}<T>(url, this.withResourceHeaders(init));
  }`,
    )
    .join('\n')

  return {
    content: `import type { CancelablePromise } from '../core/CancelablePromise';
import { ResponseValidationError } from '../client';
import type {
  ${axiosTypeImport}Client,
  ClientHeaders,
  ClientInterceptors,
  Config,
  FetchArgs,
  FetchInput,
  Logger,
  RequestArgs,
  ResponseSchema,
  ResponseValidationMode,
} from '../client';

/** Merges resource headers case-insensitively over client defaults. */
const mergeHeaders = (...sources: Array<ClientHeaders | undefined>): ClientHeaders => {
  const headers = new Map<string, { key: string; value: string }>();

  sources.forEach((source) => {
    Object.entries(source ?? {}).forEach(([key, value]) => {
      const normalizedKey = key.toLowerCase();
      if (value === null || value === undefined) {
        headers.delete(normalizedKey);
        return;
      }

      headers.set(normalizedKey, {
        key,
        value: String(value),
      });
    });
  });

  return Object.fromEntries(
    [...headers.values()].map(({ key, value }) => [key, value]),
  );
};

/** Shared transport controls inherited by every generated API resource. */
export abstract class Resource {
  protected readonly client: Client;
  private authHeaders: ClientHeaders = {};
  private headers: ClientHeaders = {};
  private query: Record<string, unknown> = {};

  constructor(client: Client) {
    this.client = client;
  }

  setConfig(config: ${config.client.name === 'angular' ? 'Partial<Config>' : 'Config'}): ReturnType<Client['setConfig']> {
    return this.client.setConfig(config);
  }

  getConfig(): ReturnType<Client['getConfig']> {
    return this.client.getConfig();
  }

  setHeaders(headers: ClientHeaders): ClientHeaders {
    this.headers = mergeHeaders(this.headers, headers);
    return this.headers;
  }

  getHeaders(): ClientHeaders {
    return this.headers;
  }

  setAuthHeaders(headers: ClientHeaders): ClientHeaders {
    this.authHeaders = mergeHeaders(this.authHeaders, headers);
    return this.authHeaders;
  }

  getAuthHeaders(): ClientHeaders {
    return this.authHeaders;
  }

  clearAuthHeaders(): void {
    this.authHeaders = {};
  }

  /** Applies query defaults to this resource; per-call values take precedence. */
  setQuery(query: Record<string, unknown>): Record<string, unknown> {
    this.query = { ...this.query, ...query };
    return this.query;
  }

  getQuery(): Record<string, unknown> {
    return this.query;
  }

  clearQuery(): void {
    this.query = {};
  }

${responseValidationResourceMethod}
  protected encodePathParam(value: unknown): string {
    const encodePath = this.client.config.ENCODE_PATH ?? encodeURIComponent;
    return encodePath(String(value));
  }

  /** Serializes OpenAPI matrix, label, and simple path parameter styles. */
  protected serializePathParam(
    name: string,
    value: unknown,
    style: string,
    explode: boolean,
  ): string {
    const encode = (item: unknown) => this.encodePathParam(item);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const entries = Object.entries(value);
      if (style === 'matrix')
        return explode
          ? entries.map(([key, item]) => ';' + encode(key) + '=' + encode(item)).join('')
          : ';' + encode(name) + '=' + entries.flatMap(([key, item]) => [encode(key), encode(item)]).join(',');
      const content = explode
        ? entries.map(([key, item]) => encode(key) + '=' + encode(item)).join(',')
        : entries.flatMap(([key, item]) => [encode(key), encode(item)]).join(',');
      return style === 'label' ? '.' + content : content;
    }
    const values = Array.isArray(value) ? value.map(encode) : [encode(value)];
    const content = values.join(',');
    if (style === 'matrix') return ';' + encode(name) + '=' + content;
    return style === 'label' ? '.' + content : content;
  }

  protected serializeQueryParam(
    value: unknown,
    style: string,
    explode: boolean,
  ): unknown {
    if (Array.isArray(value) && !explode)
      return value.join(style === 'pipeDelimited' ? '|' : style === 'spaceDelimited' ? ' ' : ',');
    if (value && typeof value === 'object' && !explode)
      return Object.entries(value).flat().join(',');
    return value;
  }

  /** Resolves an operation-level server override and its declared variables. */
  protected resolveServerUrl(
    template: string,
    defaults: Record<string, string>,
  ): string {
    if (this.client.baseUrl) return this.client.baseUrl;
    return template.replace(/\\{([^}]+)\\}/gu, (_placeholder, name: string) =>
      encodeURIComponent(
        this.client.serverVariables[template + ':' + name] ??
          defaults[name] ??
          '',
      ),
    );
  }

  protected decodeBinaryBytes(base64: string): Uint8Array {
    return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  }

  protected decodeBinaryFile(value: {
    base64: string;
    contentType?: string;
    filename?: string;
  }): Blob {
    const bytes = this.decodeBinaryBytes(value.base64);
    return value.filename
      ? new File([bytes], value.filename, { type: value.contentType })
      : new Blob([bytes], { type: value.contentType });
  }

  enableLogs(): ReturnType<Client['enableLogs']> {
    return this.client.enableLogs();
  }

  disableLogs(): ReturnType<Client['disableLogs']> {
    return this.client.disableLogs();
  }
${axiosMethods}
  get logger(): Logger {
    return this.client.logger;
  }

  get interceptors(): ClientInterceptors {
    return this.client.interceptors;
  }
${verbMethods}

  fetch<T = unknown>(
    input: FetchInput<T>,
    init?: FetchArgs<T>,
  ): CancelablePromise<T> {
    if (typeof input === 'string') {
      return this.client.fetch<T>(input, this.withResourceHeaders(init));
    }

    return this.client.fetch<T>({
      ...input,
      resourceAuthHeaders: this.authHeaders,
      resourceHeaders: this.headers,
    });
  }

  private withResourceHeaders<T>(init?: RequestArgs<T>): RequestArgs<T> {
    return {
      ...init,
      query: { ...this.query, ...init?.query },
      resourceAuthHeaders: this.authHeaders,
      resourceHeaders: this.headers,
    } as RequestArgs<T>;
  }
}
`,
    kind: 'source',
    path: 'resources/resource.ts',
  }
}

/**
 * Build resource schema artifact while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createResourceSchemaArtifact = ({
  client,
  group,
  namespace,
  openApi,
  sharedTypeNames,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Group retained by the SDK generation contract.
   */
  group: ResourceGroup

  /**
   * Namespace retained by the SDK generation contract.
   */
  namespace: NamespaceGroup

  /**
   * Open api retained by the SDK generation contract.
   */
  openApi: OpenApi

  /**
   * Shared type names retained by the SDK generation contract.
   */
  sharedTypeNames: ReadonlySet<string>
}): GeneratedSdkArtifactInput => {
  const referenced = new Set(
    collectSharedTypeImports(
      client,
      group.operations.flatMap(({ operation }) =>
        operationTypeModels(operation),
      ),
    ).filter((name) => sharedTypeNames.has(name)),
  )
  const externalReferences = sharedSchemaReferences(client, referenced)
  const inputEmitter = createMcpSchemaEmitter(
    openApi as unknown as JsonObject,
    'zod',
    externalReferences,
  )
  const outputEmitter = createMcpSchemaEmitter(
    openApi as unknown as JsonObject,
    'zod',
    externalReferences,
  )

  /**
   * Entries for SDK generation.
   */
  const entries = group.operations.map(({ operation }) => {
    const input = inputEmitter.emit(
      operationInputSchema(operation),
      'input',
      `/paths/${operation.path}/${operation.method.toLowerCase()}`,
    )
    const output = outputEmitter.emit(
      operationOutputSchema(operation),
      'output',
      `/paths/${operation.path}/${operation.method.toLowerCase()}`,
    )
    return `  ${objectKey(operation.name)}: {\n    input: ${input},\n    output: ${output},\n  },`
  })
  recordSchemaDiagnostics(client, [
    ...inputEmitter.diagnostics,
    ...outputEmitter.diagnostics,
  ])
  const definitions = [inputEmitter.definitions(), outputEmitter.definitions()]
    .filter(Boolean)
    .join('\n\n')

  const imports =
    `${externalReferences.size ? `import { ${[...new Set(externalReferences.values())].sort().join(', ')} } from '../../shared.schemas';\n` : ''}${inputEmitter.preamble(inputEmitter.usesStableValue() || outputEmitter.usesStableValue())}`.trim()

  return {
    content: [
      imports,
      definitions,
      `export const ${schemaRegistryName(group.fileSegment)} = {\n${entries.join('\n\n')}\n} as const;`,
    ]
      .filter(Boolean)
      .join('\n\n'),
    kind: 'source',
    path: `resources/${namespace.fileSegment}/${group.fileSegment}.schemas.ts`,
  }
}

/**
 * Build shared schema artifact while retaining the SDK generation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param sharedTypeNames - Names reserved for shared generated types.
 * @returns The `GeneratedSdkArtifactInput | undefined` result.
 */
const createSharedSchemaArtifact = (
  openApi: OpenApi,
  client: Client,
  sharedTypeNames: ReadonlySet<string>,
): GeneratedSdkArtifactInput | undefined => {
  const references = sharedSchemaReferences(client, sharedTypeNames)
  if (!references.size) return undefined
  const emitter = createMcpSchemaEmitter(
    openApi as unknown as JsonObject,
    'zod',
  )
  for (const key of references.keys()) {
    const separator = key.indexOf(':')
    const direction = key.slice(0, separator) as 'input' | 'output'
    const reference = key.slice(separator + 1)
    emitter.emit({ $ref: reference }, direction, reference.slice(1))
  }
  recordSchemaDiagnostics(client, emitter.diagnostics)
  return {
    content: [emitter.preamble().trim(), emitter.definitions()]
      .filter(Boolean)
      .join('\n\n'),
    kind: 'source',
    path: 'shared.schemas.ts',
  }
}

/**
 * Build resource type artifact while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createResourceTypeArtifact = ({
  client,
  config,
  group,
  namespace,
  sharedTypeNames,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: SdkRenderOptions

  /**
   * Group retained by the SDK generation contract.
   */
  group: ResourceGroup

  /**
   * Namespace retained by the SDK generation contract.
   */
  namespace: NamespaceGroup

  /**
   * Shared type names retained by the SDK generation contract.
   */
  sharedTypeNames: ReadonlySet<string>
}): GeneratedSdkArtifactInput => {
  /**
   * Alias nodes for SDK generation.
   */
  const aliasNodes = group.operations.flatMap(({ operation }) => [
    compiler.utils.toNode(
      `export type ${inputTypeName(client, operation)} = z.input<typeof ${schemaRegistryName(group.fileSegment)}.${operation.name}.input>;`,
    ),
    compiler.utils.toNode(
      `export type ${schemaResponseTypeName(client, operation)} = z.output<typeof ${schemaRegistryName(group.fileSegment)}.${operation.name}.output>;`,
    ),
  ])

  /**
   * Referenced types for SDK generation.
   */
  const referencedTypes = collectSharedTypeImports(
    client,
    group.operations.flatMap(({ operation }) => operationTypeModels(operation)),
  )

  /**
   * Shared imports for SDK generation.
   */
  const sharedImports = referencedTypes.filter((name) =>
    sharedTypeNames.has(name),
  )
  const ownedTypes = new Set(
    referencedTypes.filter((name) => !sharedTypeNames.has(name)),
  )
  aliasNodes.unshift(
    ...generateModelTypeNodes({ client, config, names: ownedTypes }),
  )
  const imports: Node[] = []
  imports.push(
    compiler.utils.toNode("import type * as z from 'zod/v4';"),
    compiler.utils.toNode(
      `import type { ${schemaRegistryName(group.fileSegment)} } from './${group.fileSegment}.schemas';`,
    ),
  )

  if (sharedImports.length) {
    imports.push(
      compiler.import.named({
        imports: sharedImports.map((name) => ({ asType: true, name })),
        module: '../../shared.types',
      }),
    )
  }

  if (
    group.operations.some(
      ({ operation }) => operation.parametersHeader.length > 0,
    )
  ) {
    imports.push(
      compiler.import.named({
        imports: [{ asType: true, name: 'ClientHeaders' }],
        module: '../../client',
      }),
    )
  }

  return {
    content: createTypeScriptFileContent([...imports, ...aliasNodes]),
    kind: 'source',
    path: `resources/${namespace.fileSegment}/${group.fileSegment}.types.ts`,
  }
}

/**
 * Build resource artifact while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createResourceArtifact = ({
  client,
  config,
  group,
  namespace,
  openApi,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: Pick<SdkRenderOptions, 'name' | 'output'>

  /**
   * Group retained by the SDK generation contract.
   */
  group: ResourceGroup

  /**
   * Namespace retained by the SDK generation contract.
   */
  namespace: NamespaceGroup

  /**
   * Open api retained by the SDK generation contract.
   */
  openApi: OpenApi
}): GeneratedSdkArtifactInput => {
  /**
   * Type imports for SDK generation.
   */
  const typeImports = group.operations.flatMap(({ operation }) =>
    operationLocalAliasImports(client, operation),
  )
  const uniqueTypeImports = [...new Set(typeImports)].sort()
  const methods = group.operations
    .map(({ operation }) =>
      operationMethod(
        client,
        operation,
        openApi,
        config,
        schemaRegistryName(group.fileSegment),
      ),
    )
    .join('\n\n')

  return {
    content: `import type { Client, RequestOptions } from '../../client';
import { Resource } from '../resource';
import { ${schemaRegistryName(group.fileSegment)} } from './${group.fileSegment}.schemas';
${uniqueTypeImports.length ? `import type { ${uniqueTypeImports.join(', ')} } from './${group.fileSegment}.types';\n` : ''}
export class ${group.className} extends Resource {
  constructor(client: Client) {
    super(client);
  }

${indent(methods, 2)}
}
`,
    kind: 'source',
    path: `resources/${namespace.fileSegment}/${group.fileSegment}.ts`,
  }
}

/**
 * Build namespace artifact while retaining the SDK generation conventions.
 * @param namespace - Containing namespace used to qualify emitted symbols.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createNamespaceArtifact = (
  namespace: NamespaceGroup,
): GeneratedSdkArtifactInput => {
  /**
   * Resources for SDK generation.
   */
  const resources = [...namespace.resources.values()].sort((left, right) =>
    left.fileSegment.localeCompare(right.fileSegment),
  )

  /**
   * Direct resource for SDK generation.
   */
  const directResource = resources.find(
    (resource) => resource.propertyName === namespace.propertyName,
  )

  /**
   * Child resources for SDK generation.
   */
  const childResources = resources.filter(
    (resource) => resource !== directResource,
  )
  if (
    directResource &&
    childResources.length === 0 &&
    directResource.className === namespace.className
  ) {
    return {
      content: `export { ${directResource.className} } from './${directResource.fileSegment}';
export { ${schemaRegistryName(directResource.fileSegment)} } from './${directResource.fileSegment}.schemas';
export type * from './${directResource.fileSegment}.types';
`,
      kind: 'source',
      path: `resources/${namespace.fileSegment}/index.ts`,
    }
  }
  const imports = resources
    .map(
      (resource) =>
        `import { ${resource.className} } from './${resource.fileSegment}';`,
    )
    .join('\n')
  const fields = childResources
    .map(
      (resource) => `  public ${resource.propertyName}: ${resource.className};`,
    )
    .join('\n')
  const assignments = childResources
    .map(
      (resource) =>
        `    this.${resource.propertyName} = new ${resource.className}(client);`,
    )
    .join('\n')
  const exports = resources
    .map(
      (resource) =>
        `export { ${resource.className} } from './${resource.fileSegment}';`,
    )
    .join('\n')
  const typeExports = resources
    .map(
      (resource) =>
        `export { ${schemaRegistryName(resource.fileSegment)} } from './${resource.fileSegment}.schemas';\nexport type * from './${resource.fileSegment}.types';`,
    )
    .join('\n')

  return {
    content: `import type { Client } from '../../client';
${imports}

export class ${namespace.className}${directResource ? ` extends ${directResource.className}` : ''} {
${fields ? `${fields}\n` : ''}

  constructor(client: Client) {
${directResource ? '    super(client);\n' : ''}${assignments}
  }
}

${exports}
${typeExports}
`,
    kind: 'source',
    path: `resources/${namespace.fileSegment}/index.ts`,
  }
}

/**
 * Build index artifact while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createIndexArtifact = ({
  client,
  config,
  namespaces,
  openApi,
  sharedTypeNames,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: SdkRenderOptions

  /**
   * Namespaces retained by the SDK generation contract.
   */
  namespaces: readonly NamespaceGroup[]

  /**
   * Open api retained by the SDK generation contract.
   */
  openApi: OpenApi

  /**
   * Shared type names retained by the SDK generation contract.
   */
  sharedTypeNames: ReadonlySet<string>
}): GeneratedSdkArtifactInput => {
  const sdkClassName = getSdkClassName({
    configuredName: config.name,
    outputPath: config.output.path,
    title: openApi.info.title,
  })
  const isAxiosClient = config.client.name === 'axios'
  const axiosTypeExport = isAxiosClient ? 'AxiosOptions, ' : ''
  const imports = namespaces
    .map(
      (namespace) =>
        `import { ${namespace.className} } from './resources/${namespace.fileSegment}/index';`,
    )
    .join('\n')
  const fields = namespaces
    .map(
      (namespace) =>
        `  public ${namespace.propertyName}: ${namespace.className};`,
    )
    .join('\n')
  const assignments = namespaces
    .map(
      (namespace) =>
        `    this.${namespace.propertyName} = new ${namespace.className}(this.client);`,
    )
    .join('\n')
  const namespaceExports = namespaces
    .map(
      (namespace) =>
        `export { ${namespace.className} } from './resources/${namespace.fileSegment}/index';`,
    )
    .join('\n\n')
  const namespaceTypeExports = namespaces
    .flatMap((namespace) =>
      [...namespace.resources.values()].map((resource) => {
        const names = [
          ...new Set(
            resource.operations.flatMap(({ operation }) =>
              operationLocalAliasImports(client, operation),
            ),
          ),
        ].sort()
        return names.length
          ? `export type { ${names.join(', ')} } from './resources/${namespace.fileSegment}/${resource.fileSegment}.types';`
          : ''
      }),
    )
    .filter(Boolean)
    .join('\n\n')
  const sharedTypeExport =
    config.types.export && sharedTypeNames.size
      ? "export * from './shared.schemas';\nexport type * from './shared.types';"
      : ''
  const treeTypeExport = config.types.tree
    ? "export type * from './types/tree';"
    : ''

  return {
    content: `import { Client, type Config } from './client';
${imports}

/** Generated SDK entrypoint with one shared client for every API domain. */
export class ${sdkClassName} {
  public client: Client;
${fields}

  constructor(config: Config${config.client.name === 'angular' ? '' : ' = {}'}) {
    this.client = new Client(config);
${assignments}
  }
}

export default ${sdkClassName};

export { ApiError, Client, FetchError, ${responseValidationValueExports.join(', ')} } from './client';

export type { ApiResult, ${axiosTypeExport}Config, ClientHeaders, ClientInterceptors, FetchArgs, FetchInput, Logger, RequestArgs, RequestOptions, ${responseValidationTypeExports.join(', ')} } from './client';

export { Resource } from './resources/resource';

${namespaceExports}

${namespaceTypeExports}

${sharedTypeExport}
${treeTypeExport}
`,
    kind: 'source',
    path: 'index.ts',
  }
}

/**
 * Build oop sdk artifacts while retaining the SDK generation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `GeneratedSdkArtifactInput[]` result.
 */
export const createOopSdkArtifacts = (
  openApi: OpenApi,
  client: Client,
  config: SdkRenderOptions,
): GeneratedSdkArtifactInput[] => {
  /**
   * Namespaces for SDK generation.
   */
  const namespaces = [...buildGroups(client, config).values()].sort(
    (left, right) => left.fileSegment.localeCompare(right.fileSegment),
  )
  const sharedTypeNames = collectSharedTypeNames(namespaces, client)
  const sharedSchemaArtifact = createSharedSchemaArtifact(
    openApi,
    client,
    sharedTypeNames,
  )

  return [
    createReadmeArtifact(openApi, client, config),
    createIndexArtifact({
      client,
      config,
      namespaces,
      openApi,
      sharedTypeNames,
    }),
    createClientArtifact(openApi, client, config),
    createResourceBaseArtifact(config),
    ...(sharedSchemaArtifact ? [sharedSchemaArtifact] : []),
    ...namespaces.flatMap((namespace) => [
      createNamespaceArtifact(namespace),
      ...[...namespace.resources.values()]
        .sort((left, right) =>
          left.fileSegment.localeCompare(right.fileSegment),
        )
        .flatMap((group) => [
          createResourceSchemaArtifact({
            client,
            group,
            namespace,
            openApi,
            sharedTypeNames,
          }),
          createResourceTypeArtifact({
            client,
            config,
            group,
            namespace,
            sharedTypeNames,
          }),
          createResourceArtifact({ client, config, group, namespace, openApi }),
        ]),
    ]),
  ]
}

/**
 * Collect shared type names for SDK generation.
 * @param namespaces - Namespace groups retained for type emission.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @returns The `Set<string>` result.
 */
const collectSharedTypeNames = (
  namespaces: readonly NamespaceGroup[],
  client: Client,
): Set<string> => {
  const owners = new Map<string, number>()
  for (const namespace of namespaces) {
    for (const group of namespace.resources.values())
      for (const name of new Set(
        collectSharedTypeImports(
          client,
          group.operations.flatMap(({ operation }) =>
            operationTypeModels(operation),
          ),
        ),
      ))
        owners.set(name, (owners.get(name) ?? 0) + 1)
  }
  return new Set(
    [...owners].filter(([, count]) => count > 1).map(([name]) => name),
  )
}

/**
 * Collect oop shared type names for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `Set<string>` result.
 */
export const collectOopSharedTypeNames = (
  client: Client,
  config: Pick<SdkRenderOptions, 'services'>,
): Set<string> =>
  collectSharedTypeNames([...buildGroups(client, config).values()], client)
