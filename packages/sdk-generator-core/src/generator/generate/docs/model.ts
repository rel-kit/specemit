import type {
  DocumentationNodeId,
  DocumentationPageKind,
  DocumentationEditableKind,
  DocumentationNodeKind,
  GeneratedEndpointStructure,
  GeneratedParameterTableStructure,
  GeneratedRequestBodyStructure,
  GeneratedResponseTableStructure,
  GeneratedSecurityStructure,
  GeneratedSdkSnippetStructure,
  GeneratedSchemaStructure,
  GeneratedExamplesStructure,
  GeneratedDocumentationTable,
  GeneratedTableStructure,
  GeneratedDocumentationStructure,
  GeneratedStructure,
  DocumentationNodeBase,
  EditableDocumentationNode,
  GeneratedStructureDocumentationNode,
  DocumentationNode,
  DocumentationPage,
  DocumentationModel,
  DocumentationModelGeneratedOutput,
  Dictionary,
  RawMediaType,
  RawParameter,
  RawRequestBody,
  RawResponse,
  RawOperation,
  RawPathItem,
  RawOperationEntry,
  CreateDocumentationModelOptions,
} from './model.types'
export type {
  DocumentationNodeId,
  DocumentationPageKind,
  DocumentationEditableKind,
  DocumentationNodeKind,
  GeneratedEndpointStructure,
  GeneratedParameterTableStructure,
  GeneratedRequestBodyStructure,
  GeneratedResponseTableStructure,
  GeneratedSecurityStructure,
  GeneratedSdkSnippetStructure,
  GeneratedSchemaStructure,
  GeneratedExamplesStructure,
  GeneratedDocumentationTable,
  GeneratedTableStructure,
  GeneratedDocumentationStructure,
  GeneratedStructure,
  EditableDocumentationNode,
  GeneratedStructureDocumentationNode,
  DocumentationNode,
  DocumentationPage,
  DocumentationModel,
  CreateDocumentationModelOptions,
} from './model.types'
import type { OpenApi, Operation } from '../../../openapi/index'
import { getPathParameterNames } from '../../../openapi/common/parser/pathParameters'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type {
  Config,
  SdkRenderOptions,
} from '@specemit/sdk-generator-shared/types/config'
import {
  buildArtifactManifest,
  createUploadPreviewArtifacts,
  type GeneratedSdkArtifactInput,
} from '../artifacts'
import {
  createOperationExampleComment,
  getSdkExampleClassName,
} from '../examples'
import {
  groupDocsParameters,
  groupDocsResponses,
  type DocsEndpointDetail,
  type DocsParameterDetail,
  type DocsRequestBodyDetail,
  type DocsResponseDetail,
} from './content'
import {
  collectDocsExamples,
  collectDocsMediaExamples,
} from '@specemit/sdk-generator-shared/generator/generate/docs/examples'
import {
  createDocumentationNodeId,
  normalizeDocumentationPath,
  resolveDocumentationOperationIdentities,
  type DocumentationOperationIdentity,
} from '@specemit/sdk-generator-shared/generator/generate/docs/ids'
import {
  createDocumentationArtifacts as createGeneratedDocumentationArtifacts,
  createDocumentationSourceOperationIndex as createGeneratedSourceOperationIndex,
} from './artifacts'
import {
  normalizeMarkdownText,
  slugifyDocsSegment,
} from '@specemit/sdk-generator-shared/generator/generate/docs/markdown'
import { getSdkMethodPath } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { createSdkInitialization } from './sdkSetup'
import { collectSecurityRequirements, formatSecurityUsage } from '../security'
import { contractAuthSample } from '../authSampleSource'

import type { DocsParameterGroups, DocsResponseGroups } from './content'
import type {
  DocsExample,
  DocsMediaExample,
} from '@specemit/sdk-generator-shared/generator/generate/docs/examples'
import {
  createRenderedDocsPreview as createGeneratedDocsPreview,
  type RenderedDocsNavItem,
  type RenderedDocsPage,
  type RenderedDocumentationPreview,
} from './preview'

import type { DocNodeId } from '@specemit/sdk-generator-shared/generator/generate/docs/documentation.types'
export type { DocNodeId } from '@specemit/sdk-generator-shared/generator/generate/docs/documentation.types'

/**
 * Operation methods used by sdk documentation.
 */
const operationMethods = new Set([
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
])

/**
 * Test object under the sdk documentation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Resolve raw paths from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Dictionary<Record<string, unknown>>` result.
 */
const getRawPaths = (
  openApi: OpenApi | Record<string, unknown>,
): Dictionary<Record<string, unknown>> =>
  (isObject(openApi.paths) ? openApi.paths : {}) as Dictionary<
    Record<string, unknown>
  >

/**
 * Resolve raw operations from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `RawOperationEntry[]` result.
 */
const getRawOperations = (
  openApi: OpenApi | Record<string, unknown>,
): RawOperationEntry[] =>
  Object.entries(getRawPaths(openApi)).flatMap(([path, pathItem]) => {
    /**
     * Operations for sdk documentation.
     */
    const operations = Object.entries(pathItem).filter(
      ([method, value]) =>
        operationMethods.has(method.toLowerCase()) && isObject(value),
    )

    return operations.map(([method, value]) => ({
      method: method.toUpperCase(),
      operation: {
        ...(value as RawOperation),
        parameters: mergeRawParameters(
          openApi,
          path,
          (pathItem as RawPathItem).parameters ?? [],
          (value as RawOperation).parameters ?? [],
        ),
      },
      path,
    }))
  })

/**
 * Method path key for sdk documentation.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @param path - Logical path resolved under this operation’s existing path rules.
 * @returns The `string` result.
 */
const methodPathKey = (method: string, path: string): string =>
  `${method.trim().toUpperCase()} ${normalizeDocumentationPath(path)}`

/**
 * Resolve open api pointer according to the sdk documentation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param ref - Reference identity carried from the source contract.
 * @returns The `unknown` result.
 */
const resolveOpenApiPointer = (
  openApi: OpenApi | Record<string, unknown>,
  ref: string | undefined,
): unknown => {
  if (!ref?.startsWith('#/')) {
    return undefined
  }

  return ref
    .slice(2)
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce<unknown>(
      (current, segment) => (isObject(current) ? current[segment] : undefined),
      openApi,
    )
}

/**
 * Resolve raw parameter according to the sdk documentation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `RawParameter` result.
 */
const resolveRawParameter = (
  openApi: OpenApi | Record<string, unknown>,
  parameter: RawParameter,
): RawParameter => {
  const resolved = resolveOpenApiPointer(openApi, parameter.$ref)
  if (!isObject(resolved)) {
    return parameter
  }

  const { $ref: _ref, ...overrides } = parameter
  return { ...(resolved as RawParameter), ...overrides }
}

/**
 * Raw parameter key for sdk documentation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `string` result.
 */
const rawParameterKey = (parameter: RawParameter): string =>
  `${parameter.in ?? ''}:${parameter.name ?? ''}`

/**
 * Merge raw parameters for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @param pathParameters - Parameters inherited from the containing OpenAPI path item.
 * @param operationParameters - Parameters already assigned to this operation.
 * @returns The `RawParameter[]` result.
 */
const mergeRawParameters = (
  openApi: OpenApi | Record<string, unknown>,
  operationPath: string,
  pathParameters: readonly RawParameter[],
  operationParameters: readonly RawParameter[],
): RawParameter[] => {
  const parameters = new Map<string, RawParameter>()

  for (const parameter of [...pathParameters, ...operationParameters]) {
    const resolved = resolveRawParameter(openApi, parameter)
    parameters.set(rawParameterKey(resolved), resolved)
  }

  for (const name of getPathParameterNames(operationPath)) {
    const key = `path:${name}`
    if (!parameters.has(key)) {
      parameters.set(key, {
        example: `${name}_example`,
        in: 'path',
        name,
        required: true,
        schema: { type: 'string' },
      })
    }
  }

  return [...parameters.values()]
}

/**
 * Resolve raw response according to the sdk documentation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param response - Upstream response or parsed response model consumed at this stage.
 * @returns The `RawResponse` result.
 */
const resolveRawResponse = (
  openApi: OpenApi | Record<string, unknown>,
  response: RawResponse,
): RawResponse => {
  const resolved = resolveOpenApiPointer(openApi, response.$ref)
  return isObject(resolved) ? (resolved as RawResponse) : response
}

/**
 * Info value for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param key - Identity used for lookup, matching or stable indexing.
 * @returns The `string | undefined` result.
 */
const infoValue = (
  openApi: OpenApi | Record<string, unknown>,
  key: string,
): string | undefined => {
  const info = isObject(openApi.info) ? openApi.info : undefined
  const value = info?.[key]
  return typeof value === 'string' && value.trim()
    ? normalizeMarkdownText(value)
    : undefined
}

/**
 * Resolve servers from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string[]` result.
 */
const getServers = (openApi: OpenApi | Record<string, unknown>): string[] => {
  const source = openApi as Record<string, unknown>
  if (Array.isArray(source.servers)) {
    return source.servers.flatMap((server) =>
      isObject(server) && typeof server.url === 'string' ? [server.url] : [],
    )
  }

  const scheme =
    Array.isArray(source.schemes) && typeof source.schemes[0] === 'string'
      ? source.schemes[0]
      : 'https'
  const host = typeof source.host === 'string' ? source.host : undefined
  const basePath = typeof source.basePath === 'string' ? source.basePath : ''
  return host ? [`${scheme}://${host}${basePath}`] : []
}

/**
 * Resolve security scheme count from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `number` result.
 */
const getSecuritySchemeCount = (
  openApi: OpenApi | Record<string, unknown>,
): number => {
  const source = openApi as Record<string, unknown>
  const components = isObject(source.components) ? source.components : undefined
  const schemes = isObject(components?.securitySchemes)
    ? components.securitySchemes
    : isObject(source.securityDefinitions)
      ? source.securityDefinitions
      : undefined
  return schemes ? Object.keys(schemes).length : 0
}

/**
 * Resolve tag descriptions from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Map<string, string>` result.
 */
const getTagDescriptions = (
  openApi: OpenApi | Record<string, unknown>,
): Map<string, string> => {
  const tags = Array.isArray(openApi.tags) ? openApi.tags : []
  return new Map(
    tags.flatMap((tag) =>
      isObject(tag) && typeof tag.name === 'string'
        ? [[tag.name, normalizeMarkdownText(String(tag.description ?? ''))]]
        : [],
    ),
  )
}

/**
 * Form body note for sdk documentation.
 * @param mediaType - Selected content type used to choose decoding, serialization or verification.
 * @returns The `string | undefined` result.
 */
const formBodyNote = (
  mediaType: string | null | undefined,
): string | undefined => {
  const normalized = mediaType?.split(';')[0]?.trim().toLowerCase()
  if (normalized === 'multipart/form-data') {
    return 'Pass a plain object for this form request. The SDK converts the object into `FormData` before sending the request.'
  }
  if (normalized === 'application/x-www-form-urlencoded') {
    return 'Pass a plain object for this form request. The SDK converts the object into `URLSearchParams` before sending the request.'
  }
  return undefined
}

/**
 * Operation title for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param raw - Unnormalized boundary value to narrow or transform.
 * @returns The `string` result.
 */
const operationTitle = (operation: Operation, raw?: RawOperation): string =>
  normalizeMarkdownText(raw?.summary ?? operation.summary ?? operation.name) ||
  operation.name

/**
 * Operation description for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param raw - Unnormalized boundary value to narrow or transform.
 * @returns The `string` result.
 */
const operationDescription = (
  operation: Operation,
  raw?: RawOperation,
): string => normalizeMarkdownText(raw?.description ?? operation.description)

/**
 * Operation tag for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param raw - Unnormalized boundary value to narrow or transform.
 * @returns The `string` result.
 */
const operationTag = (operation: Operation, raw?: RawOperation): string =>
  raw?.tags?.find((tag) => tag.trim())?.trim() || operation.service || 'General'

/**
 * Operation source ids for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string[]` result.
 */
const operationSourceIds = (operation: Operation): string[] =>
  operation.name ? [operation.name] : []

/**
 * Operation reference path for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param tag - Stable discriminator or grouping label used by the owning domain.
 * @returns The `string` result.
 */
const operationReferencePath = (operation: Operation, tag: string): string =>
  `docs/reference/(api)/${slugifyDocsSegment(tag)}/${slugifyDocsSegment(operation.name)}.mdx`

/**
 * Operation page id for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
const operationPageId = (operation: Operation): string =>
  `operation-${operation.name}`

/**
 * Page node id for sdk documentation.
 * @param pageId - Stable documentation page identifier.
 * @param slot - Selected position in the containing representation.
 * @returns The `DocNodeId` result.
 */
const pageNodeId = (pageId: string, slot: string): DocNodeId =>
  `${pageId}/generated:${slot}` as DocNodeId

/**
 * Build editable node while retaining the sdk documentation conventions.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param markdown - Markdown source whose links or sections are inspected.
 * @param sourceOperationIds - Original operation identifiers before generated name allocation.
 * @returns The `EditableDocumentationNode | undefined` result.
 */
const createEditableNode = (
  input: Parameters<typeof createDocumentationNodeId>[0],
  markdown: string,
  sourceOperationIds: readonly string[],
): EditableDocumentationNode | undefined => {
  const id = createDocumentationNodeId(input)
  if (!id) {
    return undefined
  }

  return {
    editable: true,
    id,
    kind: input.field,
    markdown: normalizeMarkdownText(markdown),
    sourceOperationIds: [...sourceOperationIds],
  }
}

/**
 * Build generated node while retaining the sdk documentation conventions.
 * @param pageId - Stable documentation page identifier.
 * @param slot - Selected position in the containing representation.
 * @param structure - Parsed type or documentation structure used for rendering.
 * @param sourceOperationIds - Original operation identifiers before generated name allocation.
 * @returns The `GeneratedStructureDocumentationNode` result.
 */
const createGeneratedNode = (
  pageId: string,
  slot: string,
  structure: GeneratedDocumentationStructure,
  sourceOperationIds: readonly string[],
): GeneratedStructureDocumentationNode => ({
  editable: false,
  id: pageNodeId(pageId, slot),
  kind: 'generated-structure',
  markdown: '',
  sourceOperationIds: [...sourceOperationIds],
  structure,
})

/**
 * To parameter details for sdk documentation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `DocsParameterDetail[]` result.
 */
const toParameterDetails = ({
  operation,
  openApi,
  rawParameters,
}: {
  /**
   * Operation retained by the sdk documentation contract.
   */
  operation: Operation

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Raw parameters retained by the sdk documentation contract.
   */
  rawParameters: readonly RawParameter[]
}): DocsParameterDetail[] => {
  const rawByKey = new Map(
    rawParameters.map((parameter) => [rawParameterKey(parameter), parameter]),
  )

  return operation.parameters
    .filter((parameter) => parameter.in !== 'body')
    .map((parameter) => {
      const raw = rawByKey.get(`${parameter.in}:${parameter.prop}`)
      return {
        description: normalizeMarkdownText(
          raw?.description ?? parameter.description,
        ),
        examples: raw ? collectDocsExamples(raw, openApi, 'request') : [],
        in: raw?.in ?? parameter.in,
        name: raw?.name ?? parameter.prop,
        required: raw?.required ?? parameter.isRequired,
      }
    })
}

/**
 * To request body detail for sdk documentation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `DocsRequestBodyDetail | undefined` result.
 */
const toRequestBodyDetail = ({
  operation,
  openApi,
  raw,
}: {
  /**
   * Operation retained by the sdk documentation contract.
   */
  operation: Operation

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Raw retained by the sdk documentation contract.
   */
  raw: RawRequestBody | undefined
}): DocsRequestBodyDetail | undefined => {
  const mediaTypes = Object.keys(raw?.content ?? {})
  const mediaType = operation.parametersBody?.mediaType
  if (!mediaTypes.length && !mediaType) {
    return undefined
  }

  const note = formBodyNote(mediaType)
  const description = [
    note,
    normalizeMarkdownText(
      raw?.description ?? operation.parametersBody?.description,
    ),
  ]
    .filter(Boolean)
    .join('\n\n')

  return {
    description: description || undefined,
    examples: collectDocsMediaExamples(raw?.content, openApi, 'request'),
    mediaTypes: mediaTypes.length ? mediaTypes : mediaType ? [mediaType] : [],
    required: raw?.required ?? operation.parametersBody?.isRequired ?? false,
  }
}

/**
 * To response details for sdk documentation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `DocsResponseDetail[]` result.
 */
const toResponseDetails = ({
  operation,
  openApi,
  rawResponses,
}: {
  /**
   * Operation retained by the sdk documentation contract.
   */
  operation: Operation

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Raw responses retained by the sdk documentation contract.
   */
  rawResponses: Dictionary<RawResponse> | undefined
}): DocsResponseDetail[] => {
  const rawEntries = Object.entries(rawResponses ?? {})
  if (rawEntries.length) {
    return rawEntries.map(([status, response]) => {
      const resolved = resolveRawResponse(openApi, response)
      return {
        description: normalizeMarkdownText(resolved.description),
        examples: collectDocsMediaExamples(
          resolved.content,
          openApi,
          'response',
        ),
        mediaTypes: Object.keys(resolved.content ?? {}),
        status,
      }
    })
  }

  return operation.responses.map((response) => ({
    description: normalizeMarkdownText(response.description),
    examples: [],
    mediaTypes: response.mediaType ? [response.mediaType] : [],
    status: String(response.code),
  }))
}

/**
 * Sdk usage lines for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string[]` result.
 */
const sdkUsageLines = (
  openApi: OpenApi | Record<string, unknown>,
  operation: Operation,
  config: Pick<SdkRenderOptions, 'name' | 'output'>,
): string[] =>
  createOperationExampleComment({
    config,
    openApi: openApi as OpenApi,
    operation,
  }).filter((line) => line !== '@example' && line !== '```ts' && line !== '```')

/**
 * Sdk configuration lines for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string[]` result.
 */
const sdkConfigurationLines = (
  openApi: OpenApi | Record<string, unknown>,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>,
): string[] => {
  const { credentials, sample } = contractAuthSample(openApi)
  const clientConfig = {
    baseUrl: 'https://api.example.com',
    globalHeaders: { 'X-Tenant-ID': 'tenant_123' },
    ...sample.config,
    ...credentials,
  }

  return [
    createSdkInitialization({
      clientName: config.client.name,
      className: getSdkExampleClassName(openApi, config),
      configuration: clientConfig,
    }),
  ]
}

/**
 * All source operation ids for sdk documentation.
 * @param operations - Selected operations in their existing declaration order.
 * @returns The `string[]` result.
 */
const allSourceOperationIds = (operations: readonly Operation[]): string[] => [
  ...new Set(operations.flatMap(operationSourceIds)),
]

/**
 * Operation identity inputs for sdk documentation.
 * @param operations - Selected operations in their existing declaration order.
 * @param rawByMethodPath - Original operation definitions indexed by HTTP method and path.
 * @returns The `{ method: import("packages/sdk-generator/src/openapi/common/interfaces/client").Method; operationId: string | null; path: string; }[]` result.
 */
const operationIdentityInputs = (
  operations: readonly Operation[],
  rawByMethodPath: ReadonlyMap<string, RawOperationEntry>,
) =>
  operations.map((operation) => ({
    method: operation.method,
    operationId:
      rawByMethodPath.get(methodPathKey(operation.method, operation.path))
        ?.operation.operationId ?? operation.id,
    path: operation.path,
  }))

/**
 * Operation data for sdk documentation.
 * @param operations - Selected operations in their existing declaration order.
 * @param rawByMethodPath - Original operation definitions indexed by HTTP method and path.
 * @param identities - Allocated stable identifiers for the selected model entries.
 * @returns The `{ identity: DocumentationOperationIdentity; operation: Operation; raw: RawOperation | undefined; rawParameters: RawParameter[]; tag: string; title: string; }[]` result.
 */
const operationData = (
  operations: readonly Operation[],
  rawByMethodPath: ReadonlyMap<string, RawOperationEntry>,
  identities: readonly DocumentationOperationIdentity[],
) =>
  operations.map((operation, index) => {
    const rawEntry = rawByMethodPath.get(
      methodPathKey(operation.method, operation.path),
    )
    const raw = rawEntry?.operation
    return {
      identity: identities[index],
      operation,
      raw,
      rawParameters: raw?.parameters ?? [],
      tag: operationTag(operation, raw),
      title: operationTitle(operation, raw),
    }
  })

/**
 * Build generated output while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `DocumentationModelGeneratedOutput` result.
 */
const createGeneratedOutput = ({
  client,
  config,
  openApi,
  sourceFileName,
}: {
  /**
   * Client retained by the sdk documentation contract.
   */
  client: Client

  /**
   * Config retained by the sdk documentation contract; `grouping` is the SDK's method grouping.
   */
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'> &
    Pick<Config, 'grouping'>

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Source file name retained by the sdk documentation contract.
   */
  sourceFileName?: string | undefined
}): DocumentationModelGeneratedOutput => {
  const artifacts = createGeneratedDocumentationArtifacts(
    openApi as OpenApi,
    client,
    config,
  )
  const sourceOperationIdsByPath = createGeneratedSourceOperationIndex(
    openApi as OpenApi,
    client,
  )
  const previewArtifacts = createUploadPreviewArtifacts({
    artifacts: buildArtifactManifest(artifacts).artifacts,
    sourceOperationIdsByPath,
  })

  return {
    artifacts,
    preview: createGeneratedDocsPreview({
      artifacts: previewArtifacts,
      clientName: config.client.name,
      configuredName: config.name,
      // Without it an operation the artifacts do not describe would print its path-mode call.
      grouping: config.grouping,
      openApi,
      outputPath: config.output.path,
      sourceFileName,
    }),
    sourceOperationIdsByPath,
  }
}

/**
 * Build documentation model while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `DocumentationModel` result.
 */
export const createDocumentationModel = ({
  client,
  config = {
    client: { name: 'fetch' },
    name: undefined,
    output: { format: false, lint: false, path: '' },
  },
  openApi,
  sourceFileName,
  onProgress,
}: CreateDocumentationModelOptions): DocumentationModel => {
  /**
   * Operations for sdk documentation.
   */
  const operations = client.services.flatMap((service) => service.operations)
  const rawByMethodPath = new Map(
    getRawOperations(openApi).map((entry) => [
      methodPathKey(entry.method, entry.path),
      entry,
    ]),
  )
  const identities = resolveDocumentationOperationIdentities(
    operationIdentityInputs(operations, rawByMethodPath),
  )
  const data = operationData(operations, rawByMethodPath, identities)
  const sourceIds = allSourceOperationIds(operations)
  const overviewTitle =
    infoValue(openApi, 'title') ??
    sourceFileName?.trim() ??
    'OpenAPI documentation'
  const overviewSummary = infoValue(openApi, 'summary') ?? ''
  const overviewDescription = infoValue(openApi, 'description') ?? ''
  const servers = getServers(openApi)

  /**
   * Tags for sdk documentation.
   */
  const tags = [...new Set(data.map(({ tag }) => tag))].sort((left, right) =>
    left.localeCompare(right),
  )
  const tagDescriptions = getTagDescriptions(openApi)

  /**
   * Operation groups for sdk documentation.
   */
  const operationGroups = tags.map((tag) => ({
    name: tag,
    operations: data.filter((entry) => entry.tag === tag),
  }))

  /**
   * Model names for sdk documentation.
   */
  const modelNames = [
    ...new Set(
      client.models
        .map((model) => model.meta?.name ?? model.name)
        .filter(Boolean),
    ),
  ].sort((left, right) => left.localeCompare(right))
  const overviewPageId = 'overview'

  /**
   * Overview nodes for sdk documentation.
   */
  const overviewNodes = [
    createEditableNode(
      { field: 'title', kind: 'overview' },
      overviewTitle,
      sourceIds,
    ),
    createEditableNode(
      { field: 'summary', kind: 'overview' },
      overviewSummary,
      sourceIds,
    ),
    createEditableNode(
      { field: 'description', kind: 'overview' },
      overviewDescription,
      sourceIds,
    ),
    createGeneratedNode(
      overviewPageId,
      'readiness',
      {
        table: {
          columns: ['Signal', 'Value'],
          rows: [
            ['Operations', String(operations.length)],
            ['Resource groups', String(tags.length || 1)],
            ['Models', String(modelNames.length)],
            ['Servers', String(servers.length)],
            ['Authentication', String(getSecuritySchemeCount(openApi))],
          ],
        },
        type: 'table',
      },
      sourceIds,
    ),
    createGeneratedNode(
      overviewPageId,
      'servers',
      {
        table: {
          columns: ['Server'],
          rows: servers.map((server) => [server]),
        },
        type: 'table',
      },
      sourceIds,
    ),
    createGeneratedNode(
      overviewPageId,
      'schemas',
      {
        name: 'schemas',
        schema: modelNames,
        type: 'schema',
      },
      sourceIds,
    ),
    createGeneratedNode(
      overviewPageId,
      'sdk-configuration',
      {
        lines: sdkConfigurationLines(openApi, config),
        type: 'sdk-snippet',
      },
      sourceIds,
    ),
  ].filter((node): node is DocumentationNode => Boolean(node))

  onProgress?.(0, data.length)

  /**
   * Operation pages for sdk documentation.
   */
  const operationPages = data.map(
    ({ identity, operation, raw, rawParameters, tag, title }, index) => {
      const pageId = operationPageId(operation)
      const semanticOperationKey = identity?.key
      const sourceIdsForPage = operationSourceIds(operation)
      const parameters = toParameterDetails({
        operation,
        openApi,
        rawParameters,
      })
      const requestBody = toRequestBodyDetail({
        operation,
        openApi,
        raw: raw?.requestBody,
      })
      const responses = toResponseDetails({
        operation,
        openApi,
        rawResponses: raw?.responses,
      })
      const endpoint: DocsEndpointDetail = {
        method: operation.method,
        path: operation.path,
        sdkMethod: getSdkMethodPath(operation),
        tag,
      }

      /**
       * Nodes for sdk documentation.
       */
      const nodes = [
        createEditableNode(
          {
            field: 'title',
            kind: 'operation',
            operationKey: semanticOperationKey ?? '',
          },
          title,
          sourceIdsForPage,
        ),
        createEditableNode(
          {
            field: 'summary',
            kind: 'operation',
            operationKey: semanticOperationKey ?? '',
          },
          normalizeMarkdownText(raw?.summary ?? operation.summary),
          sourceIdsForPage,
        ),
        createEditableNode(
          {
            field: 'description',
            kind: 'operation',
            operationKey: semanticOperationKey ?? '',
          },
          operationDescription(operation, raw),
          sourceIdsForPage,
        ),
        createGeneratedNode(
          pageId,
          'endpoint',
          { endpoint, type: 'endpoint' },
          sourceIdsForPage,
        ),
        createGeneratedNode(
          pageId,
          'parameters',
          {
            groups: groupDocsParameters(parameters),
            parameters,
            type: 'parameter-table',
          },
          sourceIdsForPage,
        ),
      ].filter((node): node is DocumentationNode => Boolean(node))

      if (requestBody) {
        nodes.push(
          createGeneratedNode(
            pageId,
            'request-body',
            { requestBody, type: 'request-body' },
            sourceIdsForPage,
          ),
        )
      }

      nodes.push(
        createGeneratedNode(
          pageId,
          'responses',
          {
            groups: groupDocsResponses(responses),
            responses,
            type: 'response-table',
          },
          sourceIdsForPage,
        ),
      )

      /**
       * Security for sdk documentation.
       */
      const security = collectSecurityRequirements(
        openApi,
        raw ?? operation,
      ).flatMap((requirement) => requirement.schemes.map(formatSecurityUsage))
      if (security.length) {
        nodes.push(
          createGeneratedNode(
            pageId,
            'security',
            { requirements: security, type: 'security' },
            sourceIdsForPage,
          ),
        )
      }

      const sdkUsage = sdkUsageLines(openApi, operation, config)
      if (sdkUsage.length) {
        nodes.push(
          createGeneratedNode(
            pageId,
            'sdk-usage',
            { lines: sdkUsage, type: 'sdk-snippet' },
            sourceIdsForPage,
          ),
        )
      }

      onProgress?.(index + 1, data.length)
      return {
        id: pageId,
        kind: 'operation' as const,
        nodes: nodes.filter((node): node is DocumentationNode => Boolean(node)),
        operationId: operation.name,
        sourceArtifactPath: operationReferencePath(operation, tag),
        title,
      }
    },
  )

  /**
   * Tag pages for sdk documentation.
   */
  const tagPages = operationGroups.map(
    ({ name, operations: tagOperations }) => {
      const pageId = `tag-${slugifyDocsSegment(name)}`

      /**
       * Tag source ids for sdk documentation.
       */
      const tagSourceIds = tagOperations.flatMap(({ operation }) =>
        operationSourceIds(operation),
      )

      /**
       * Nodes for sdk documentation.
       */
      const nodes = [
        createEditableNode(
          { field: 'title', kind: 'tag', tag: name },
          name,
          tagSourceIds,
        ),
        createEditableNode(
          { field: 'description', kind: 'tag', tag: name },
          tagDescriptions.get(name) ?? '',
          tagSourceIds,
        ),
        createGeneratedNode(
          pageId,
          'operations',
          {
            table: {
              columns: ['Operation', 'Path', 'SDK method'],
              rows: tagOperations.map(({ operation, title }) => [
                title,
                operation.path,
                getSdkMethodPath(operation),
              ]),
            },
            type: 'table',
          },
          tagSourceIds,
        ),
      ].filter((node): node is DocumentationNode => Boolean(node))
      return {
        id: pageId,
        kind: 'tag' as const,
        nodes: nodes.filter((node): node is DocumentationNode => Boolean(node)),
        sourceArtifactPath: `docs/${slugifyDocsSegment(name)}.md`,
        title: name,
      }
    },
  )

  const sdkConfigurationPage: DocumentationPage = {
    id: 'sdk-configuration',
    kind: 'overview',
    nodes: [
      createGeneratedNode(
        'sdk-configuration',
        'configuration',
        {
          lines: sdkConfigurationLines(openApi, config),
          type: 'sdk-snippet',
        },
        sourceIds,
      ),
    ],
    sourceArtifactPath: 'docs/reference/sdk-configuration.mdx',
    title: 'SDK Overview',
  }

  const navigation: RenderedDocsNavItem[] = [
    { id: 'overview', path: '#overview', title: 'Overview' },
    {
      id: 'sdk-configuration',
      path: '#sdk-configuration',
      title: 'SDK Overview',
    },
    ...operationGroups.map(({ name, operations: tagOperations }) => ({
      children: tagOperations.map(({ operation, title }) => ({
        id: operationPageId(operation),
        operationId: operation.name,
        path: `#${operationPageId(operation)}`,
        title,
      })),
      id: `tag-${slugifyDocsSegment(name)}`,
      path: `#tag-${slugifyDocsSegment(name)}`,
      title: name,
    })),
  ]

  const generatedOutput = createGeneratedOutput({
    client,
    config,
    openApi,
    sourceFileName,
  })

  return {
    generatedOutput,
    navigation,
    pages: [
      {
        id: overviewPageId,
        kind: 'overview',
        nodes: overviewNodes,
        sourceArtifactPath: 'docs/reference/index.mdx',
        title: overviewTitle,
      },
      sdkConfigurationPage,
      ...tagPages,
      ...operationPages,
    ],
  }
}
