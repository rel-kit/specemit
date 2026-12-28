import type {
  Dictionary,
  RawExample,
  RawMediaType,
  RawParameter,
  RawRequestBody,
  RawResponse,
  RawOperation,
  RawPathItem,
  RawOperationEntry,
  ArtifactOperationMetadata,
  OverviewArtifactCategory,
  OverviewOperationGroup,
  OverviewNextRead,
  RenderedDocsNavItem,
  RenderedDocsPage,
  RenderedDocumentationPreview,
  CreateRenderedDocsPreviewOptions,
  DocsPreviewOptions,
} from './preview.types'
export type {
  RenderedDocsNavItem,
  RenderedDocsPage,
  RenderedDocumentationPreview,
  CreateRenderedDocsPreviewOptions,
} from './preview.types'
import type { OpenApi } from '../../../openapi/index'
import { getOperationName } from '../../../openapi/common/parser/operation'
import { getPathParameterNames } from '../../../openapi/common/parser/pathParameters'
import type {
  Config,
  SdkRenderOptions,
} from '@specemit/sdk-generator-shared/types/config'
import type { UploadPreviewArtifact } from '../artifacts'
import {
  createStartHereItems,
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
  normalizeMarkdownText,
  slugifyDocsSegment,
} from '@specemit/sdk-generator-shared/generator/generate/docs/markdown'
import { getSdkExampleClassName } from '../examples'
import {
  isRedundantResourceName,
  toIdentifier,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { chooseSdkExampleCall, sdkExampleLines } from '../sdkExampleCall'
import { renderSdkUsageCall } from '../sdkUsageSnippet'
import { createSdkInitialization } from './sdkSetup'
import {
  collectOperationSecurityMap,
  collectSecurityRequirements,
  formatSecurityUsage,
} from '../security'

/**
 * Multipart form body note used by sdk documentation.
 */
const multipartFormBodyNote =
  'Pass a plain object for this form request. The SDK converts the object into `FormData` before sending the request.'

/**
 * Url encoded form body note used by sdk documentation.
 */
const urlEncodedFormBodyNote =
  'Pass a plain object for this form request. The SDK converts the object into `URLSearchParams` before sending the request.'

/**
 * Default preview options for sdk documentation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `DocsPreviewOptions` result.
 */
const defaultPreviewOptions = ({
  clientName = 'fetch',
  configuredName,
  outputPath = '',
}: Pick<
  CreateRenderedDocsPreviewOptions,
  'clientName' | 'configuredName' | 'outputPath'
>): DocsPreviewOptions => ({
  client: { name: clientName },
  name: configuredName,
  output: { format: false, lint: false, path: outputPath },
})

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
 * Resolve info from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Record<string, unknown>` result.
 */
const getInfo = (
  openApi: OpenApi | Record<string, unknown>,
): Record<string, unknown> => (isObject(openApi.info) ? openApi.info : {})

/**
 * Resolve servers from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string[]` result.
 */
const getServers = (openApi: OpenApi | Record<string, unknown>): string[] => {
  const sourceDocument = openApi as Record<string, unknown>

  if (Array.isArray(sourceDocument.servers)) {
    return sourceDocument.servers.flatMap((server: unknown) =>
      isObject(server) && typeof server.url === 'string' ? [server.url] : [],
    )
  }

  const scheme =
    Array.isArray(sourceDocument.schemes) &&
    typeof sourceDocument.schemes[0] === 'string'
      ? sourceDocument.schemes[0]
      : 'https'
  const host =
    typeof sourceDocument.host === 'string' ? sourceDocument.host : undefined
  const basePath =
    typeof sourceDocument.basePath === 'string' ? sourceDocument.basePath : ''

  return host ? [`${scheme}://${host}${basePath}`] : []
}

/**
 * Resolve schema count from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `number` result.
 */
const getSchemaCount = (openApi: OpenApi | Record<string, unknown>): number => {
  const sourceDocument = openApi as Record<string, unknown>
  const components = isObject(sourceDocument.components)
    ? sourceDocument.components
    : undefined
  const schemas = isObject(components?.schemas)
    ? components?.schemas
    : isObject(sourceDocument.definitions)
      ? sourceDocument.definitions
      : undefined

  return schemas ? Object.keys(schemas).length : 0
}

/**
 * Resolve security scheme count from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `number` result.
 */
const getSecuritySchemeCount = (
  openApi: OpenApi | Record<string, unknown>,
): number => {
  const sourceDocument = openApi as Record<string, unknown>
  const components = isObject(sourceDocument.components)
    ? sourceDocument.components
    : undefined
  const securitySchemes = isObject(components?.securitySchemes)
    ? components?.securitySchemes
    : isObject(sourceDocument.securityDefinitions)
      ? sourceDocument.securityDefinitions
      : undefined

  return securitySchemes ? Object.keys(securitySchemes).length : 0
}

/**
 * Resolve tags from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `{ description?: string | undefined; name: string; }[]` result.
 */
const getTags = (
  openApi: OpenApi | Record<string, unknown>,
): {
  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Name retained by the sdk documentation contract.
   */
  name: string
}[] =>
  Array.isArray(openApi.tags)
    ? openApi.tags.flatMap((tag) =>
        isObject(tag) && typeof tag.name === 'string'
          ? [
              {
                ...(typeof tag.description === 'string'
                  ? { description: normalizeMarkdownText(tag.description) }
                  : {}),
                name: tag.name,
              },
            ]
          : [],
      )
    : []

/**
 * Parameter key for sdk documentation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `string` result.
 */
const parameterKey = (parameter: RawParameter): string =>
  `${parameter.in ?? ''}:${parameter.name ?? ''}`

/**
 * Resolve parameter according to the sdk documentation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `RawParameter` result.
 */
const resolveParameter = (
  openApi: OpenApi | Record<string, unknown>,
  parameter: RawParameter,
): RawParameter => {
  const resolved = resolveOpenApiPointer(openApi, parameter.$ref)
  if (!isObject(resolved)) {
    return parameter
  }

  const { $ref: _ref, ...overrides } = parameter
  return {
    ...(resolved as RawParameter),
    ...overrides,
  }
}

/**
 * Merge operation parameters for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @param pathParameters - Parameters inherited from the containing OpenAPI path item.
 * @param operationParameters - Parameters already assigned to this operation.
 * @returns The `RawParameter[]` result.
 */
const mergeOperationParameters = (
  openApi: OpenApi | Record<string, unknown>,
  operationPath: string,
  pathParameters: readonly RawParameter[],
  operationParameters: readonly RawParameter[],
): RawParameter[] => {
  const parametersByKey = new Map<string, RawParameter>()

  pathParameters.forEach((parameter) => {
    const resolvedParameter = resolveParameter(openApi, parameter)
    parametersByKey.set(parameterKey(resolvedParameter), resolvedParameter)
  })
  operationParameters.forEach((parameter) => {
    const resolvedParameter = resolveParameter(openApi, parameter)
    parametersByKey.set(parameterKey(resolvedParameter), resolvedParameter)
  })
  getPathParameterNames(operationPath).forEach((name) => {
    const key = `path:${name}`
    if (!parametersByKey.has(key)) {
      parametersByKey.set(key, {
        example: `${name}_example`,
        in: 'path',
        name,
        required: true,
        schema: {
          type: 'string',
        },
      })
    }
  })

  return [...parametersByKey.values()]
}

/**
 * Operation id fallback for sdk documentation.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @param index - Zero-based position in the current ordered collection.
 * @returns The `string` result.
 */
const operationIdFallback = (
  method: string,
  operationPath: string,
  index: number,
): string =>
  `${method}_${operationPath.replace(/[^a-zA-Z0-9]+/g, '_')}_${index}`

/**
 * To display label for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const toDisplayLabel = (value: string): string =>
  value
    .replace(/[{}]/g, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => {
      if (/^[a-z]\d+$/i.test(part)) {
        return part.toUpperCase()
      }

      return `${part.charAt(0).toUpperCase()}${part.slice(1)}`
    })
    .join(' ')

/**
 * Fallback tag from path for sdk documentation.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @returns The `string` result.
 */
const fallbackTagFromPath = (operationPath: string): string =>
  toDisplayLabel(staticPathSegments(operationPath)[0] ?? '') || 'General'

/**
 * Fallback operation title for sdk documentation.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @returns The `string` result.
 */
const fallbackOperationTitle = (
  method: string,
  operationPath: string,
): string => `${method.toUpperCase()} ${operationPath}`

/**
 * Fallback overview title for sdk documentation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
const fallbackOverviewTitle = ({
  openApi,
  sourceFileName,
}: {
  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Source file name retained by the sdk documentation contract.
   */
  sourceFileName?: string | undefined
}): string => {
  const info = getInfo(openApi)
  const infoTitle = typeof info.title === 'string' ? info.title.trim() : ''
  const fileTitle = sourceFileName?.trim() ?? ''

  return infoTitle || fileTitle || 'OpenAPI documentation'
}

/**
 * Collect operations for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `RawOperationEntry[]` result.
 */
const collectOperations = (
  openApi: OpenApi | Record<string, unknown>,
): RawOperationEntry[] =>
  Object.entries(getRawPaths(openApi)).flatMap(([operationPath, pathItem]) => {
    const pathParameters = Array.isArray((pathItem as RawPathItem).parameters)
      ? (pathItem as RawPathItem).parameters ?? []
      : []

    return Object.entries(pathItem)
      .filter(
        ([method, value]) =>
          operationMethods.has(method.toLowerCase()) && isObject(value),
      )
      .map(([method, value], index) => {
        const operation = value as RawOperation
        const sourceOperationId =
          typeof operation.operationId === 'string' && operation.operationId
            ? operation.operationId
            : operationIdFallback(method, operationPath, index)
        const operationId = getOperationName(
          operationPath,
          method,
          sourceOperationId,
        )
        const tag =
          operation.tags?.find((item) => item.trim().length > 0) ??
          fallbackTagFromPath(operationPath)
        const title =
          typeof operation.summary === 'string' && operation.summary.trim()
            ? operation.summary
            : fallbackOperationTitle(method, operationPath)

        return {
          method: method.toUpperCase(),
          operation: {
            ...operation,
            parameters: mergeOperationParameters(
              openApi,
              operationPath,
              pathParameters,
              operation.parameters ?? [],
            ),
          },
          operationId,
          path: operationPath,
          tag,
          title,
        }
      })
  })

/**
 * Collect examples for sdk documentation.
 * @param source - Source data or source identity consumed by this operation.
 * @returns The `RawExample[]` result.
 */
const collectExamples = (source: {
  /**
   * Example retained by the sdk documentation contract.
   */
  example?: unknown

  /**
   * Examples retained by the sdk documentation contract.
   */
  examples?: Dictionary<{
    /**
     * Summary retained by the sdk documentation contract.
     */
    summary?: string | undefined

    /**
     * Value retained by the sdk documentation contract.
     */
    value?: unknown
  }>
}): RawExample[] => {
  if (source.example !== undefined) {
    return [{ value: source.example }]
  }

  return Object.entries(source.examples ?? {})
    .map(([name, example]) => ({
      name,
      summary: example.summary,
      value: example.value,
    }))
    .filter((example) => example.value !== undefined)
}

/**
 * Static path segments for sdk documentation.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @returns The `string[]` result.
 */
const staticPathSegments = (operationPath: string): string[] =>
  operationPath
    .split('/')
    .filter(Boolean)
    .filter((segment) => !segment.startsWith('{') && !segment.endsWith('}'))

/**
 * Sdk method path for sdk documentation.
 * @param operationEntry - Selected operation together with its source identity.
 * @returns The `string` result.
 */
const sdkMethodPath = (operationEntry: RawOperationEntry): string => {
  const namespaceName = staticPathSegments(operationEntry.path)[0] ?? 'api'
  const namespaceProperty = toIdentifier(namespaceName, 'api')
  const resourceProperty = toIdentifier(
    isRedundantResourceName(namespaceName, operationEntry.tag)
      ? namespaceName
      : operationEntry.tag,
    'default',
  )

  if (namespaceProperty === resourceProperty) {
    return `sdk.${namespaceProperty}.${operationEntry.operationId}`
  }

  return `sdk.${namespaceProperty}.${resourceProperty}.${operationEntry.operationId}`
}

/**
 * Sdk namespace path for sdk documentation.
 * @param operationEntry - Selected operation together with its source identity.
 * @returns The `string` result.
 */
const sdkNamespacePath = (operationEntry: RawOperationEntry): string => {
  const parts = sdkMethodPath(operationEntry).split('.')
  return parts.length > 1 ? `${parts.slice(0, -1).join('.')}.*` : 'sdk.*'
}

/**
 * Operation key for sdk documentation.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @returns The `string` result.
 */
const operationKey = (method: string, operationPath: string): string =>
  `${method.toUpperCase()} ${operationPath}`

/**
 * Unquote frontmatter value for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const unquoteFrontmatterValue = (value: string): string =>
  value.replace(/^['"](.+)['"]$/, '$1')

/**
 * Frontmatter value for sdk documentation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @param field - Selected object or schema field.
 * @returns The `string | undefined` result.
 */
const frontmatterValue = (
  content: string,
  field: string,
): string | undefined => {
  const value = content
    .match(new RegExp(`^\\s+${field}:\\s*(.+)$`, 'm'))?.[1]
    ?.trim()

  return value ? unquoteFrontmatterValue(value) : undefined
}

/**
 * Form body note from artifact for sdk documentation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `string | undefined` result.
 */
const formBodyNoteFromArtifact = (content: string): string | undefined => {
  if (content.includes(multipartFormBodyNote)) {
    return multipartFormBodyNote
  }

  if (content.includes(urlEncodedFormBodyNote)) {
    return urlEncodedFormBodyNote
  }

  return undefined
}

/**
 * Collect artifact operation metadata for sdk documentation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `Map<string, ArtifactOperationMetadata>` result.
 */
const collectArtifactOperationMetadata = (
  artifacts: readonly UploadPreviewArtifact[],
): Map<string, ArtifactOperationMetadata> => {
  const metadata = new Map<string, ArtifactOperationMetadata>()

  artifacts.forEach((artifact) => {
    if (artifact.kind !== 'docs' || !artifact.path.endsWith('.mdx')) {
      return
    }

    const method = frontmatterValue(artifact.content, 'method')
    const operationPath = frontmatterValue(artifact.content, 'path')
    const operationId = frontmatterValue(artifact.content, 'operationId')

    if (!method || !operationPath || !operationId) {
      return
    }

    metadata.set(operationKey(method, operationPath), {
      formBodyNote: formBodyNoteFromArtifact(artifact.content),
      method,
      operationId,
      path: operationPath,
      sdkMethod: frontmatterValue(artifact.content, 'sdkMethod'),
    })
  })

  return metadata
}

/**
 * Resolve operation entries from artifacts according to the sdk documentation contract.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @param operations - Selected operations in their existing declaration order.
 * @returns The `RawOperationEntry[]` result.
 */
const resolveOperationEntriesFromArtifacts = (
  artifacts: readonly UploadPreviewArtifact[],
  operations: readonly RawOperationEntry[],
): RawOperationEntry[] => {
  const metadata = collectArtifactOperationMetadata(artifacts)

  return operations.map((operation) => {
    const resolved = metadata.get(
      operationKey(operation.method, operation.path),
    )

    if (!resolved) {
      return operation
    }

    return {
      ...operation,
      formBodyNote: resolved.formBodyNote,
      operationId: resolved.operationId,
      sdkMethod: resolved.sdkMethod,
    }
  })
}

/**
 * Fallback parameter value for sdk documentation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `unknown` result.
 */
const fallbackParameterValue = (parameter: RawParameter): unknown => {
  if (parameter.name?.toLowerCase().includes('id')) {
    return `${parameter.name}_example`
  }

  return 'example'
}

/**
 * Parameter example value for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `unknown` result.
 */
const parameterExampleValue = (
  openApi: OpenApi | Record<string, unknown>,
  parameter: RawParameter,
): unknown =>
  collectDocsExamples(parameter, openApi, 'request')[0]?.value ??
  collectExamples(parameter)[0]?.value ??
  fallbackParameterValue(parameter)

/**
 * Request body example value for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `unknown` result.
 */
const requestBodyExampleValue = (
  openApi: OpenApi | Record<string, unknown>,
  operation: RawOperation,
): unknown =>
  Object.values(operation.requestBody?.content ?? {})
    .flatMap((media) => collectDocsExamples(media, openApi, 'request'))
    .find((example) => example.value !== undefined)?.value

/**
 * To parameter details for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `DocsParameterDetail[]` result.
 */
const toParameterDetails = (
  openApi: OpenApi | Record<string, unknown>,
  parameters: readonly RawParameter[],
): DocsParameterDetail[] =>
  parameters.map((parameter) => ({
    description: normalizeMarkdownText(parameter.description),
    examples: collectDocsExamples(parameter, openApi, 'request'),
    in: parameter.in ?? '',
    name: parameter.name ?? 'parameter',
    required: parameter.required ?? false,
  }))

/**
 * To request body detail for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param requestBody - Declared request body and media variants for this operation.
 * @param formBodyNote - Existing request-body explanation rendered with the operation.
 * @returns The `DocsRequestBodyDetail | undefined` result.
 */
const toRequestBodyDetail = (
  openApi: OpenApi | Record<string, unknown>,
  requestBody: RawRequestBody | undefined,
  formBodyNote?: string | undefined,
): DocsRequestBodyDetail | undefined =>
  requestBody?.content
    ? {
        description:
          [formBodyNote, normalizeMarkdownText(requestBody.description)]
            .filter(Boolean)
            .join('\n\n') || undefined,
        examples: collectDocsMediaExamples(
          requestBody.content,
          openApi,
          'request',
        ),
        mediaTypes: Object.keys(requestBody.content),
        required: requestBody.required ?? false,
      }
    : undefined

/**
 * To response details for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param responses - Declared response variants used for status, media and model selection.
 * @returns The `DocsResponseDetail[]` result.
 */
const toResponseDetails = (
  openApi: OpenApi | Record<string, unknown>,
  responses: Dictionary<RawResponse> | undefined,
): DocsResponseDetail[] =>
  Object.entries(responses ?? {}).map(([status, response]) => {
    const resolvedResponse = resolveResponse(openApi, response)
    return {
      description: normalizeMarkdownText(resolvedResponse.description),
      examples: collectDocsMediaExamples(
        resolvedResponse.content,
        openApi,
        'response',
      ),
      mediaTypes: Object.keys(resolvedResponse.content ?? {}),
      status,
    }
  })

/**
 * Sdk usage lines for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operationEntry - Selected operation together with its source identity.
 * @param methodPath - Combined HTTP method/path identity used to match operations.
 * @returns The `string[]` result.
 */
const sdkUsageLines = (
  openApi: OpenApi | Record<string, unknown>,
  operationEntry: RawOperationEntry,
  methodPath = sdkMethodPath(operationEntry),
): string[] => {
  const { operation } = operationEntry
  const args: unknown[] = []

  ;(operation.parameters ?? [])
    .filter((parameter) => parameter.in === 'path')
    .forEach((parameter) => {
      args.push(parameterExampleValue(openApi, parameter))
    })

  const body = requestBodyExampleValue(openApi, operation)
  if (body !== undefined) {
    args.push(body)
  }

  /**
   * Query for sdk documentation.
   */
  const query = (operation.parameters ?? [])
    .filter((parameter) => parameter.in === 'query')
    .reduce<Record<string, unknown>>((values, parameter) => {
      if (parameter.name) {
        values[parameter.name] = parameterExampleValue(openApi, parameter)
      }
      return values
    }, {})

  if (Object.keys(query).length) {
    args.push(query)
  }

  return renderSdkUsageCall(methodPath, args)
}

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
 * Resolve response according to the sdk documentation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param response - Upstream response or parsed response model consumed at this stage.
 * @returns The `RawResponse` result.
 */
const resolveResponse = (
  openApi: OpenApi | Record<string, unknown>,
  response: RawResponse,
): RawResponse => {
  const resolved = resolveOpenApiPointer(openApi, response.$ref)
  return isObject(resolved) ? (resolved as RawResponse) : response
}

/**
 * Collect security for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string[]` result.
 */
const collectSecurity = (
  operation: RawOperation,
  openApi: OpenApi | Record<string, unknown>,
): string[] => {
  return collectSecurityRequirements(openApi, operation).map(
    (requirement, index, requirements) => {
      const label = requirements.length > 1 ? `Option ${index + 1}: ` : ''
      return `${label}${requirement.schemes.map(formatSecurityUsage).join(' + ')}`
    },
  )
}

/**
 * Auth setup lines for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string[]` result.
 */
const authSetupLines = (
  openApi: OpenApi | Record<string, unknown>,
  options: DocsPreviewOptions,
): string[] => {
  const globalRequirements = collectSecurityRequirements(openApi)
  const operationRequirements =
    [...collectOperationSecurityMap(openApi).values()].find(
      (requirements) => requirements.length > 0,
    ) ?? []
  const requirements = globalRequirements.length
    ? globalRequirements
    : operationRequirements
  if (!requirements.length) {
    return []
  }

  return createSdkInitialization({
    clientName: options.client.name,
    className: getSdkExampleClassName(openApi, options),
    configuration: {
      baseUrl: 'https://api.example.com',
      authHeaders: {
        Authorization: 'Bearer YOUR_BEARER_TOKEN',
      },
    },
  }).split('\n')
}

/**
 * Sdk configuration for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param options - Options controlling this operation under the owning domain contract.
 * @param operations - Operation entries of the previewed client; they supply the example call.
 * @returns The computed result under the existing sdk documentation contract.
 */
const sdkConfiguration = (
  openApi: OpenApi | Record<string, unknown>,
  options: DocsPreviewOptions,
  operations: readonly RawOperationEntry[],
): {
  /**
   * Client defaults retained by the sdk documentation contract.
   */
  clientDefaults: string[]

  /**
   * Error format retained by the sdk documentation contract.
   */
  errorFormat: string[]

  /**
   * Interceptors retained by the sdk documentation contract.
   */
  interceptors: string[]

  /**
   * Notes retained by the sdk documentation contract.
   */
  notes: string[]

  /**
   * Per request retained by the sdk documentation contract.
   */
  perRequest: string[]

  /**
   * Resource controls retained by the sdk documentation contract.
   */
  resourceControls: string[]

  /**
   * Response format retained by the sdk documentation contract.
   */
  responseFormat: string[]

  /**
   * Runtime retained by the sdk documentation contract.
   */
  runtime: string[]

  /**
   * Session cookies retained by the sdk documentation contract.
   */
  sessionCookies: string[]
} => {
  const globalRequirements = collectSecurityRequirements(openApi)
  const operationRequirements =
    [...collectOperationSecurityMap(openApi).values()].find(
      (requirements) => requirements.length > 0,
    ) ?? []
  const requirements = globalRequirements.length
    ? globalRequirements
    : operationRequirements
  const clientDefaults = createSdkInitialization({
    clientName: options.client.name,
    className: getSdkExampleClassName(openApi, options),
    configuration: {
      baseUrl: 'https://api.example.com',
      globalHeaders: {
        'X-Tenant-ID': 'tenant_123',
      },
      ...(requirements.length
        ? {
            authHeaders: {
              Authorization: 'Bearer YOUR_BEARER_TOKEN',
            },
          }
        : {}),
      WITH_CREDENTIALS: true,
      CREDENTIALS: 'include',
    },
  }).split('\n')
  const isAxiosClient = options.client.name === 'axios'
  // Examples use a call this client really exposes, not a fixed sample path.
  const example = chooseSdkExampleCall(
    operations,
    (entry) => ({
      method: entry.method,
      inputs:
        (entry.operation.parameters ?? []).length +
        (entry.operation.requestBody ? 1 : 0),
    }),
    (entry) => sdkUsageLines(openApi, entry),
  )
  const resource = example.resourcePath

  return {
    clientDefaults,
    errorFormat: [
      "import { ApiError } from './index';",
      'try {',
      ...sdkExampleLines(example, '', 2),
      '} catch (error) {',
      '  if (error instanceof ApiError) {',
      '    console.error(error.status, error.body);',
      '  }',
      '}',
    ],
    interceptors: [
      'sdk.client.interceptors.before.use((request) => request);',
      'sdk.client.interceptors.after.use((response) => response);',
    ],
    notes: [
      '`authHeaders`, `setAuthHeaders`, resource auth headers, and per-call `headers` send authentication values as plain headers.',
      '`setHeaders` and `globalHeaders` send headers with every request.',
      '`setAuthHeaders` sends auth headers as plain headers with every request.',
      'Every generated resource can define resource-local normal headers and auth headers.',
      'Generated resource methods accept a `headers` argument for per-call headers.',
      '`options.cookies` carries explicit cookie parameters.',
      'HttpOnly cookies cannot be read by the SDK; `WITH_CREDENTIALS` and `CREDENTIALS` tell the browser to attach them.',
      ...(isAxiosClient
        ? [
            '`setAxiosOptions` configures axios defaults such as `withCredentials` and `timeout`.',
          ]
        : []),
      '`interceptors.before` and `interceptors.after` provide dynamic request/response hooks.',
      'Default methods resolve response bodies; `services.response: response` resolves ApiResult objects.',
      '`ApiError` exposes `url`, `status`, `statusText`, `body`, and generated request options for failed responses.',
      "`validateResponses` (`'throw'`, `'warn'` or `'off'`, on the client or per call) decides what a schema mismatch does; `'throw'` raises `ResponseValidationError`.",
      '`sdk.client.fetch` keeps client defaults available for fully custom methods.',
      '`sdk.client.get`, `sdk.client.post`, and the other HTTP verb helpers cover raw requests with fixed methods.',
    ],
    perRequest: [
      "await sdk.client.get('/resource', {",
      "  headers: { 'X-Request-ID': 'req_123' },",
      '  query: { page: 1 },',
      "  cookies: { session_id: 'SESSION_ID' },",
      '});',
    ],
    resourceControls: [
      `${resource}.setAuthHeaders({ 'X-API-Key': apiKey });`,
      `${resource}.setHeaders({ 'X-Request-ID': 'req_123' });`,
      `${resource}.enableLogs();`,
      `${resource}.interceptors.before.use((request) => request);`,
      ...sdkExampleLines(example, ''),
    ],
    responseFormat: [
      ...sdkExampleLines(example, 'result'),
      ...sdkExampleLines(example, 'response'),
      'console.log(response.url, response.ok, response.status, response.statusText, response.body);',
    ],
    runtime: [
      "sdk.client.setHeaders({ 'X-Tenant-ID': 'tenant_456' });",
      "sdk.client.setHeaders({ 'X-Debug-Mode': null });",
      'sdk.client.setAuthHeaders({ Authorization: `Bearer ${token}` });',
      'sdk.client.enableLogs();',
    ],
    sessionCookies: isAxiosClient
      ? [
          'sdk.client.setAxiosOptions({',
          '  withCredentials: true,',
          '  timeout: 10000,',
          '});',
        ]
      : [
          'sdk.client.setConfig({',
          '  WITH_CREDENTIALS: true,',
          "  CREDENTIALS: 'include',",
          '});',
        ],
  }
}

/**
 * Docs artifact paths for sdk documentation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `string[]` result.
 */
const docsArtifactPaths = (
  artifacts: readonly UploadPreviewArtifact[],
): string[] =>
  artifacts
    .filter((artifact) => artifact.kind === 'docs')
    .map((artifact) => artifact.path)
    .sort((left, right) => left.localeCompare(right))

/**
 * Artifact category metadata used by sdk documentation.
 */
const artifactCategoryMetadata: Record<
  UploadPreviewArtifact['kind'],
  {
    /**
     * Description retained by the sdk documentation contract.
     */
    description: string

    /**
     * Label retained by the sdk documentation contract.
     */
    label: string
  }
> = {
  docs: {
    description: 'Generated Markdown and API reference pages for review.',
    label: 'Documentation',
  },
  metadata: {
    description: 'Package metadata and generated manifest files.',
    label: 'Metadata',
  },
  sdk: {
    description: 'SDK source, models, service modules, and runtime helpers.',
    label: 'SDK files',
  },
}

/**
 * Collect artifact categories for sdk documentation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `OverviewArtifactCategory[]` result.
 */
const collectArtifactCategories = (
  artifacts: readonly UploadPreviewArtifact[],
): OverviewArtifactCategory[] => {
  /**
   * Counts for sdk documentation.
   */
  const counts = artifacts.reduce<Map<UploadPreviewArtifact['kind'], number>>(
    (categories, artifact) => {
      categories.set(artifact.kind, (categories.get(artifact.kind) ?? 0) + 1)
      return categories
    },
    new Map(),
  )

  return (['sdk', 'docs', 'metadata'] as const).flatMap((kind) => {
    const count = counts.get(kind) ?? 0
    if (!count) {
      return []
    }

    const metadata = artifactCategoryMetadata[kind]
    return [
      {
        count,
        description: metadata.description,
        kind,
        label: metadata.label,
      },
    ]
  })
}

/**
 * Collect operation groups for sdk documentation.
 * @param operations - Selected operations in their existing declaration order.
 * @returns The `OverviewOperationGroup[]` result.
 */
const collectOperationGroups = (
  operations: readonly RawOperationEntry[],
): OverviewOperationGroup[] => {
  const grouped = new Map<string, RawOperationEntry[]>()

  operations.forEach((operation) => {
    grouped.set(operation.tag, [
      ...(grouped.get(operation.tag) ?? []),
      operation,
    ])
  })

  return [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, groupOperations]) => {
      const firstOperation = [...groupOperations].sort((left, right) =>
        left.title.localeCompare(right.title),
      )[0]

      return {
        firstOperationId: firstOperation?.operationId,
        firstOperationTitle: firstOperation?.title,
        name,
        operationCount: groupOperations.length,
        path: `#tag-${slugifyDocsSegment(name)}`,
        sdkNamespaces: [...new Set(groupOperations.map(sdkNamespacePath))],
      }
    })
}

/**
 * Build generation flow diagram while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
const createGenerationFlowDiagram = ({
  artifactCategories,
  modelCount,
  operationCount,
  operationGroups,
  servers,
}: {
  /**
   * Artifact categories retained by the sdk documentation contract.
   */
  artifactCategories: readonly OverviewArtifactCategory[]

  /**
   * Model count retained by the sdk documentation contract.
   */
  modelCount: number

  /**
   * Operation count retained by the sdk documentation contract.
   */
  operationCount: number

  /**
   * Operation groups retained by the sdk documentation contract.
   */
  operationGroups: readonly OverviewOperationGroup[]

  /**
   * Servers retained by the sdk documentation contract.
   */
  servers: readonly string[]
}): string => {
  /**
   * Plural for sdk documentation.
   * @param count - Workload count recorded by this operation.
   * @param singular - Singular label used when formatting a workload count.
   * @param pluralLabel - Plural label used when formatting a workload count.
   * @returns The `string` result.
   */
  const plural = (
    count: number,
    singular: string,
    pluralLabel = `${singular}s`,
  ): string => `${count} ${count === 1 ? singular : pluralLabel}`

  /**
   * Label for sdk documentation.
   * @param value - Value examined or transformed by the declared operation.
   * @returns The `string` result.
   */
  const label = (value: string): string =>
    value.replace(/\\/g, '\\\\').replace(/"/g, "'").replace(/\s+/g, ' ').trim()

  /**
   * Artifact count for sdk documentation.
   * @param kind - Discriminator selecting the representation or validation branch.
   * @returns The `number` result.
   */
  const artifactCount = (kind: OverviewArtifactCategory['kind']): number =>
    artifactCategories.find((category) => category.kind === kind)?.count ?? 0
  const visibleGroups = operationGroups.slice(0, 6)
  const hiddenGroupCount = Math.max(
    operationGroups.length - visibleGroups.length,
    0,
  )
  const lines = [
    'graph LR',
    '    contract["OpenAPI contract"] --> model["Parsed API model"]',
    `    model --> operations["${plural(operationCount, 'operation')}"]`,
    `    model --> schemas["${plural(modelCount, 'schema')}"]`,
    `    model --> servers["${servers.length ? plural(servers.length, 'server') : 'No servers declared'}"]`,
    `    model --> sdk["SDK artifacts (${artifactCount('sdk')})"]`,
    `    model --> docs["API reference pages (${artifactCount('docs')})"]`,
    `    sdk --> methods["${plural(operationCount, 'typed method')}"]`,
    `    docs --> pages["${plural(operationCount, 'operation page')}"]`,
    `    operations --> groups["${plural(operationGroups.length || 1, 'resource group')}"]`,
  ]

  visibleGroups.forEach((group, index) => {
    const groupId = `group_${index}`
    const docsId = `group_${index}_docs`
    const sdkId = `group_${index}_sdk`
    const namespaceLabel =
      group.sdkNamespaces.length === 1
        ? group.sdkNamespaces[0] ?? 'sdk.*'
        : `${group.sdkNamespaces.length} SDK namespaces`

    lines.push(
      `    groups --> ${groupId}["${label(`${group.name} (${plural(group.operationCount, 'op')})`)}"]`,
      `    ${groupId} --> ${sdkId}["${label(namespaceLabel)}"]`,
      `    ${groupId} --> ${docsId}["${label(plural(group.operationCount, 'operation page'))}"]`,
    )
  })

  if (hiddenGroupCount) {
    lines.push(
      `    groups --> moreGroups["${plural(hiddenGroupCount, 'more group')}"]`,
    )
  }

  return lines.join('\n')
}

/**
 * Build next read links while retaining the sdk documentation conventions.
 * @param operationGroups - Ordered service/resource operation groups.
 * @returns The `OverviewNextRead[]` result.
 */
const createNextReadLinks = (
  operationGroups: readonly OverviewOperationGroup[],
): OverviewNextRead[] =>
  operationGroups
    .filter((group) => group.firstOperationId && group.firstOperationTitle)
    .slice(0, 6)
    .map((group) => ({
      description: `${group.operationCount} operation${group.operationCount === 1 ? '' : 's'} in ${group.name}`,
      pageId: `operation-${group.firstOperationId}`,
      path: `#operation-${group.firstOperationId}`,
      title: group.firstOperationTitle ?? group.name,
    }))

/**
 * Find overview source artifact path for sdk documentation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `string | undefined` result.
 */
const findOverviewSourceArtifactPath = (
  artifacts: readonly UploadPreviewArtifact[],
): string | undefined =>
  artifacts.find((artifact) => artifact.path === 'docs/reference/index.mdx')
    ?.path ??
  artifacts.find((artifact) => artifact.path === 'docs/overview.md')?.path ??
  docsArtifactPaths(artifacts)[0]

/**
 * Find operation source artifact path for sdk documentation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @param operationId - Stable operation identifier retained across rendering and documentation.
 * @returns The `string | undefined` result.
 */
const findOperationSourceArtifactPath = (
  artifacts: readonly UploadPreviewArtifact[],
  operationId: string,
): string | undefined =>
  artifacts.find(
    (artifact) =>
      artifact.kind === 'docs' &&
      artifact.path.startsWith('docs/reference/') &&
      artifact.path.endsWith('.mdx') &&
      !artifact.path.endsWith('/index.mdx') &&
      artifact.sourceOperationIds.includes(operationId),
  )?.path ??
  artifacts.find(
    (artifact) =>
      artifact.kind === 'docs' &&
      artifact.sourceOperationIds.includes(operationId),
  )?.path

/**
 * Find operation source artifact for sdk documentation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @param operationId - Stable operation identifier retained across rendering and documentation.
 * @returns The `UploadPreviewArtifact | undefined` result.
 */
const findOperationSourceArtifact = (
  artifacts: readonly UploadPreviewArtifact[],
  operationId: string,
): UploadPreviewArtifact | undefined =>
  artifacts.find(
    (artifact) =>
      artifact.kind === 'docs' &&
      artifact.path.startsWith('docs/reference/') &&
      artifact.path.endsWith('.mdx') &&
      !artifact.path.endsWith('/index.mdx') &&
      artifact.sourceOperationIds.includes(operationId),
  ) ??
  artifacts.find(
    (artifact) =>
      artifact.kind === 'docs' &&
      artifact.sourceOperationIds.includes(operationId),
  )

/**
 * Artifact sdk method for sdk documentation.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @param operationId - Stable operation identifier retained across rendering and documentation.
 * @returns The `string | undefined` result.
 */
const artifactSdkMethod = (
  artifacts: readonly UploadPreviewArtifact[],
  operationId: string,
): string | undefined =>
  findOperationSourceArtifact(artifacts, operationId)
    ?.content.match(/^\s+sdkMethod:\s*(.+)$/m)?.[1]
    ?.trim()

/**
 * Build overview page while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `RenderedDocsPage` result.
 */
const createOverviewPage = ({
  artifacts,
  openApi,
  operations,
  options,
  sourceFileName,
}: {
  /**
   * Artifacts retained by the sdk documentation contract.
   */
  artifacts: readonly UploadPreviewArtifact[]

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Operations retained by the sdk documentation contract.
   */
  operations: readonly RawOperationEntry[]

  /**
   * Options retained by the sdk documentation contract.
   */
  options: DocsPreviewOptions

  /**
   * Source file name retained by the sdk documentation contract.
   */
  sourceFileName?: string | undefined
}): RenderedDocsPage => {
  const info = getInfo(openApi)
  const title = fallbackOverviewTitle({ openApi, sourceFileName })
  const operationGroups = collectOperationGroups(operations)
  const artifactCategories = collectArtifactCategories(artifacts)
  const servers = getServers(openApi)
  const modelCount = getSchemaCount(openApi)

  return {
    content: {
      artifactCategories,
      authSetup: authSetupLines(openApi, options),
      description:
        typeof info.description === 'string'
          ? normalizeMarkdownText(info.description)
          : undefined,
      generationFlow: createGenerationFlowDiagram({
        artifactCategories,
        modelCount,
        operationCount: operations.length,
        operationGroups,
        servers,
      }),
      nextReads: createNextReadLinks(operationGroups),
      operationCount: operations.length,
      operationGroups,
      readiness: {
        authSchemeCount: getSecuritySchemeCount(openApi),
        modelCount,
        operationCount: operations.length,
        resourceGroupCount: operationGroups.length,
        serverCount: servers.length,
      },
      security: collectSecurity({}, openApi),
      servers,
      sdkConfiguration: sdkConfiguration(openApi, options, operations),
      startHere: createStartHereItems(),
      summary:
        typeof info.summary === 'string'
          ? normalizeMarkdownText(info.summary)
          : undefined,
      tags: getTags(openApi),
      version: typeof info.version === 'string' ? info.version : undefined,
    },
    id: 'overview',
    kind: 'overview',
    sourceArtifactPath: findOverviewSourceArtifactPath(artifacts),
    title,
  }
}

/**
 * Build operation page while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `RenderedDocsPage` result.
 */
const createOperationPage = ({
  artifacts,
  openApi,
  operationEntry,
  options,
}: {
  /**
   * Artifacts retained by the sdk documentation contract.
   */
  artifacts: readonly UploadPreviewArtifact[]

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi | Record<string, unknown>

  /**
   * Operation entry retained by the sdk documentation contract.
   */
  operationEntry: RawOperationEntry

  /**
   * Options retained by the sdk documentation contract.
   */
  options: DocsPreviewOptions
}): RenderedDocsPage => {
  const {
    method,
    operation,
    operationId,
    path: operationPath,
    tag,
    title,
  } = operationEntry
  const sdkMethod =
    operationEntry.sdkMethod ??
    artifactSdkMethod(artifacts, operationId) ??
    sdkMethodPath(operationEntry)
  const endpoint: DocsEndpointDetail = {
    method,
    path: operationPath,
    sdkMethod,
    tag,
  }
  const parameters = toParameterDetails(openApi, operation.parameters ?? [])
  const requestBody = toRequestBodyDetail(
    openApi,
    operation.requestBody,
    operationEntry.formBodyNote,
  )
  const responses = toResponseDetails(openApi, operation.responses)

  return {
    content: {
      description: normalizeMarkdownText(operation.description),
      endpoint,
      method,
      parameterGroups: groupDocsParameters(parameters),
      parameters,
      path: operationPath,
      requestBody,
      responseGroups: groupDocsResponses(responses),
      responses,
      security: collectSecurity(operation, openApi),
      sdkMethod,
      sdkUsage: sdkUsageLines(openApi, operationEntry, sdkMethod),
      summary: normalizeMarkdownText(operation.summary),
      tag,
    },
    id: `operation-${operationId}`,
    kind: 'operation',
    operationId,
    sourceArtifactPath: findOperationSourceArtifactPath(artifacts, operationId),
    title,
  }
}

/**
 * Build sdk configuration page while retaining the sdk documentation conventions.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param options - Options controlling this operation under the owning domain contract.
 * @param operations - Operation entries of the previewed client; they supply the example call.
 * @returns The `RenderedDocsPage` result.
 */
const createSdkConfigurationPage = (
  artifacts: readonly UploadPreviewArtifact[],
  openApi: OpenApi | Record<string, unknown>,
  options: DocsPreviewOptions,
  operations: readonly RawOperationEntry[],
): RenderedDocsPage => ({
  content: {
    authSetup: authSetupLines(openApi, options),
    sdkConfiguration: sdkConfiguration(openApi, options, operations),
  },
  id: 'sdk-configuration',
  kind: 'overview',
  sourceArtifactPath:
    artifacts.find(
      (artifact) => artifact.path === 'docs/reference/sdk-configuration.mdx',
    )?.path ?? 'docs/reference/sdk-configuration.mdx',
  title: 'SDK Overview',
})

/**
 * Build navigation while retaining the sdk documentation conventions.
 * @param operations - Selected operations in their existing declaration order.
 * @returns The `RenderedDocsNavItem[]` result.
 */
const createNavigation = (
  operations: readonly RawOperationEntry[],
): RenderedDocsNavItem[] => {
  /**
   * Tags for sdk documentation.
   */
  const tags = [...new Set(operations.map((operation) => operation.tag))].sort(
    (left, right) => left.localeCompare(right),
  )

  return [
    {
      id: 'overview',
      path: '#overview',
      title: 'Overview',
    },
    {
      id: 'sdk-configuration',
      path: '#sdk-configuration',
      title: 'SDK Overview',
    },
    ...tags.map((tag) => {
      /**
       * Tag operations for sdk documentation.
       */
      const tagOperations = operations.filter(
        (operation) => operation.tag === tag,
      )
      const tagId = `tag-${slugifyDocsSegment(tag)}`

      return {
        children: tagOperations.map((operation) => ({
          id: `operation-${operation.operationId}`,
          operationId: operation.operationId,
          path: `#operation-${operation.operationId}`,
          title: operation.title,
        })),
        id: tagId,
        path: `#${tagId}`,
        title: tag,
      }
    }),
  ]
}

/**
 * Build rendered docs preview while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `RenderedDocumentationPreview` result.
 */
export const createRenderedDocsPreview = ({
  artifacts,
  clientName,
  configuredName,
  openApi,
  outputPath,
  sourceFileName,
}: CreateRenderedDocsPreviewOptions): RenderedDocumentationPreview => {
  const options = defaultPreviewOptions({
    clientName,
    configuredName,
    outputPath,
  })
  const operations = resolveOperationEntriesFromArtifacts(
    artifacts,
    collectOperations(openApi),
  )
  const overview = createOverviewPage({
    artifacts,
    openApi,
    operations,
    options,
    sourceFileName,
  })

  /**
   * Operation pages for sdk documentation.
   */
  const operationPages = operations.map((operationEntry) =>
    createOperationPage({
      artifacts,
      openApi,
      operationEntry,
      options,
    }),
  )
  const sdkConfigurationPage = createSdkConfigurationPage(
    artifacts,
    openApi,
    options,
    operations,
  )

  return {
    navigation: createNavigation(operations),
    overview,
    pages: [overview, sdkConfigurationPage, ...operationPages],
    sourceArtifactPaths: docsArtifactPaths(artifacts),
  }
}
