import { operationPointer } from '../../../openapi/common/parser/parseLocation'
import type {
  Dictionary,
  RawMediaType,
  RawParameter,
  RawRequestBody,
  RawResponse,
  RawOperation,
  RawOperationEntry,
  RawPathItem,
  ReferenceTreeNode,
} from './artifacts.types'
import path from 'node:path'

import type { OpenApi, Operation } from '../../../openapi/index'
import { getPathParameterNames } from '../../../openapi/common/parser/pathParameters'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type {
  DocsOptions,
  SdkRenderOptions,
} from '@specemit/sdk-generator-shared/types/config'
import type { GeneratedSdkArtifactInput } from '../artifacts'
import { createDocsTagResolver } from './tagGroups'
import {
  createStartHereItems,
  renderEndpointSummary,
  renderParameterGroups,
  renderReadinessSummary,
  renderRequestBodyDetail,
  renderResponseGroups,
  renderStartHere,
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
  markdownEscape,
  markdownInlineCode,
  normalizeMarkdownText,
  slugifyDocsSegment,
} from '@specemit/sdk-generator-shared/generator/generate/docs/markdown'
import { escapeMdx } from '@specemit/sdk-generator-shared/generator/generate/docs/mdx'
import {
  createOperationExampleComment,
  getSdkExampleClassName,
} from '../examples'
import { getSdkMethodPath } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { responseValidationReadmeLines } from '../responseValidation'
import { sdkExampleLines } from '../sdkExampleCall'
import { chooseOperationExampleCall } from '../sdkExampleCall.operations'
import { createSdkInitialization } from './sdkSetup'
import {
  collectOperationSecurityMap,
  collectSecurityRequirements,
  formatSecurityUsage,
} from '../security'
import { authSample } from '../authSample'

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
  typeof value === 'object' && value !== null

/**
 * Resolve raw paths from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Dictionary<Record<string, unknown>>` result.
 */
const getRawPaths = (openApi: OpenApi): Dictionary<Record<string, unknown>> =>
  (isObject(openApi.paths) ? openApi.paths : {}) as Dictionary<
    Record<string, unknown>
  >

/**
 * Resolve servers from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string[]` result.
 */
const getServers = (openApi: OpenApi): string[] => {
  if ('openapi' in openApi) {
    return (openApi.servers ?? []).map((server) => server.url).filter(Boolean)
  }

  const scheme = openApi.schemes?.[0] ?? 'https'
  const host = openApi.host
  if (!host) {
    return []
  }

  return [`${scheme}://${host}${openApi.basePath ?? ''}`]
}

/**
 * Collect raw operations for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `RawOperationEntry[]` result.
 */
const collectRawOperations = (openApi: OpenApi): RawOperationEntry[] => {
  const entries: RawOperationEntry[] = []

  Object.entries(getRawPaths(openApi)).forEach(([operationPath, pathItem]) => {
    const pathParameters = Array.isArray((pathItem as RawPathItem).parameters)
      ? (pathItem as RawPathItem).parameters ?? []
      : []

    Object.entries(pathItem).forEach(([method, value]) => {
      if (!operationMethods.has(method.toLowerCase()) || !isObject(value)) {
        return
      }

      const operation = value as RawOperation
      entries.push({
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
        path: operationPath,
      })
    })
  })

  return entries
}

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
  openApi: OpenApi,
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
  openApi: OpenApi,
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
 * Operation key for sdk documentation.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @returns The `string` result.
 */
const operationKey = (method: string, operationPath: string): string =>
  `${method.toUpperCase()} ${operationPath}`

/**
 * Build operation lookup for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Map<string, RawOperationEntry>` result.
 */
const buildOperationLookup = (
  openApi: OpenApi,
): Map<string, RawOperationEntry> => {
  const lookup = new Map<string, RawOperationEntry>()

  collectRawOperations(openApi).forEach((entry) => {
    lookup.set(operationKey(entry.method, entry.path), entry)
  })

  return lookup
}

/**
 * Resolve open api pointer according to the sdk documentation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param ref - Reference identity carried from the source contract.
 * @returns The `unknown` result.
 */
const resolveOpenApiPointer = (
  openApi: OpenApi,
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
  openApi: OpenApi,
  response: RawResponse,
): RawResponse => {
  const resolved = resolveOpenApiPointer(openApi, response.$ref)
  if (!isObject(resolved)) {
    return response
  }

  return resolved as RawResponse
}

/**
 * Build security while retaining the sdk documentation conventions.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string[]` result.
 */
const renderSecurity = (
  operation: RawOperation | undefined,
  openApi: OpenApi,
): string[] => {
  const requirements = collectSecurityRequirements(openApi, operation)
  if (!requirements.length) {
    return []
  }

  const lines = ['## Authentication', '']

  requirements.forEach((requirement, index) => {
    const label = requirements.length > 1 ? `Option ${index + 1}: ` : ''
    lines.push(
      `- ${label}${requirement.schemes.map(formatSecurityUsage).join(' + ')}`,
    )
  })

  return [...lines, '']
}

/**
 * Build auth setup while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string[]` result.
 */
const renderAuthSetup = (
  openApi: OpenApi,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>,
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

  return [
    '## SDK Authentication Setup',
    '',
    '```ts title="Configure auth headers"',
    createSdkInitialization({
      clientName: config.client.name,
      className: getSdkExampleClassName(openApi, config),
      configuration: {
        baseUrl: 'https://api.example.com',
        ...authSample(requirements).config,
      },
    }),
    '```',
    '',
  ]
}

/**
 * Build sdk configuration example while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Record<string, unknown>` result.
 */
const createSdkConfigurationExample = (
  openApi: OpenApi,
): Record<string, unknown> => {
  const globalRequirements = collectSecurityRequirements(openApi)
  const operationRequirements =
    [...collectOperationSecurityMap(openApi).values()].find(
      (requirements) => requirements.length > 0,
    ) ?? []
  const requirements = globalRequirements.length
    ? globalRequirements
    : operationRequirements

  return {
    baseUrl: 'https://api.example.com',
    globalHeaders: {
      'X-Tenant-ID': 'tenant_123',
    },
    ...authSample(requirements).config,
    WITH_CREDENTIALS: true,
    CREDENTIALS: 'include',
  }
}

/**
 * Test axios generated client under the sdk documentation contract.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isAxiosGeneratedClient = (config: DocsOptions): boolean =>
  config.client.name === 'axios'

/**
 * Build sdk request configuration while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param client - Parsed client whose operations supply the example call.
 * @returns The `string[]` result.
 */
const renderSdkRequestConfiguration = (
  openApi: OpenApi,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>,
  client: Client,
): string[] => {
  const sdkClassName = getSdkExampleClassName(openApi, config)
  // Examples use a call this client really exposes, not a fixed sample path.
  const example = chooseOperationExampleCall(
    openApi,
    client.services.flatMap((service) => service.operations),
    config,
  )
  const resource = example.resourcePath
  const lines = [
    '## SDK Request Configuration',
    '',
    'The generated SDK follows a resource-oriented request shape: configure defaults once on the client, then pass request-specific headers, query values, cookies, or body data at the call site.',
    '',
    '```ts title="Client defaults"',
    createSdkInitialization({
      clientName: config.client.name,
      className: sdkClassName,
      configuration: createSdkConfigurationExample(openApi),
    }),
    '```',
    '',
    '### Runtime config',
    '',
    '```ts title="Update defaults after initialization"',
    "sdk.client.setConfig({ baseUrl: 'https://api.example.com/v2' });",
    "sdk.client.setHeaders({ 'X-Tenant-ID': 'tenant_456' });",
    "sdk.client.setHeaders({ 'X-Debug-Mode': null });",
    'sdk.client.setAuthHeaders({ Authorization: `Bearer ${token}` });',
    '',
    'sdk.client.enableLogs();',
    '```',
    '',
    '- `setConfig` updates the same runtime config used by generated resource methods and raw client/resource request helpers.',
    '- `setHeaders` merges headers case-insensitively and treats `null` or `undefined` as a removal signal.',
    '- `setAuthHeaders` stores auth headers separately and generated methods send them as plain headers with every request.',
    '- `enableLogs` and `disableLogs` toggle debug logging for the shared client logger.',
    '',
    '### Resource controls',
    '',
    'Every generated resource extends the shared `Resource` base. Resource headers override client headers for calls made through that resource.',
    '',
    '```ts title="Control the client from a resource"',
    `${resource}.setAuthHeaders({ 'X-API-Key': apiKey });`,
    `${resource}.setHeaders({ 'X-Request-ID': 'req_123' });`,
    `${resource}.enableLogs();`,
    `${resource}.interceptors.before.use((request) => request);`,
    ...sdkExampleLines(example, ''),
    '```',
    '',
    'Resource auth headers apply to calls made through that resource. Per-call headers win over resource and client auth headers.',
    '',
    '### Per-request overrides',
    '',
    '```ts title="Per-request headers and cookies"',
    "await sdk.client.get('/resource', {",
    "  headers: { 'X-Request-ID': 'req_123' },",
    '  query: { page: 1 },',
    "  cookies: { session_id: 'SESSION_ID' },",
    '});',
    '```',
    '',
    '- Use `authHeaders`, `setAuthHeaders`, resource auth headers, or per-call `headers` to send authentication values as plain headers.',
    '- `globalHeaders` sends headers with every request. The legacy `HEADERS` resolver is still supported for generated core clients.',
    '- Each generated resource method accepts a `headers` argument for per-call headers. Passing `null` or `undefined` for a header removes it from the final request.',
    '- Explicit cookie parameters are passed through the final `options.cookies` argument or through raw client/resource request helpers.',
    '',
    '### HttpOnly session cookies',
    '',
    'Better Auth, NextAuth, and similar session packages often store session values in httpOnly cookies. The SDK cannot read those cookies in JavaScript. Enable credentials so the browser attaches them to requests.',
    '',
    '```ts title="Fetch client session cookies"',
    `const sdk = new ${sdkClassName}({`,
    "  baseUrl: 'https://api.example.com',",
    '  WITH_CREDENTIALS: true,',
    "  CREDENTIALS: 'include',",
    '});',
    '```',
    '',
  ]

  if (isAxiosGeneratedClient(config)) {
    lines.push(
      '```ts title="Axios client session cookies"',
      'sdk.client.setAxiosOptions({',
      '  timeout: 10000,',
      '  withCredentials: true,',
      '});',
      '```',
      '',
      '- Axios options are merged before the generated request values. Request URL, method, body, headers, and abort signal stay controlled by the SDK call, while axios defaults such as `timeout`, `adapter`, and `withCredentials` remain configurable.',
      '',
    )
  }

  lines.push(
    '### Interceptors and logging',
    '',
    '```ts title="Before and after hooks"',
    'sdk.client.interceptors.before.use((request) => ({',
    '  ...request,',
    '  headers: {',
    '    ...request.headers,',
    "    'X-Request-ID': crypto.randomUUID(),",
    '  },',
    '}));',
    '',
    'sdk.client.interceptors.after.use((response) => {',
    "  sdk.client.logger.debug('SDK response received', response);",
    '  return response;',
    '});',
    '```',
    '',
    '- `logger` accepts `debug`, `info`, `warn`, and `error`. Debug logs are silenced unless the client is created or updated with `debug: true`.',
    '- `interceptors.before` runs before the HTTP request is sent. `interceptors.after` runs after the raw HTTP response is received.',
    '- `sdk.client.fetch` is available as an escape hatch when a request needs the same client defaults with a fully custom method.',
    '- `sdk.client.get`, `sdk.client.post`, and the other HTTP verb helpers are available for raw requests when only the path is custom.',
    '',
    '### Response and error format',
    '',
    'By default, generated methods resolve with the response body typed from the OpenAPI success response.',
    '',
    '```ts title="Default response body"',
    ...sdkExampleLines(example, 'result'),
    '```',
    '',
    "When the generator is configured with `services.response: 'response'`, generated methods resolve an `ApiResult<T>` object with `url`, `ok`, `status`, `statusText`, and `body`.",
    '',
    '```ts title="Full response object"',
    ...sdkExampleLines(example, 'response'),
    'if (response.ok) {',
    '  console.log(response.status, response.body);',
    '}',
    '```',
    '',
    'Non-success responses throw `ApiError`. The error includes `url`, `status`, `statusText`, `body`, and the original generated `request` options.',
    '',
    '```ts title="Error handling"',
    "import { ApiError } from './index';",
    '',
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
      '### Response validation',
      sdkClassName,
      example,
    ),
  )

  return lines
}

/**
 * To parameter details for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `DocsParameterDetail[]` result.
 */
const toParameterDetails = (
  openApi: OpenApi,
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
 * @returns The `DocsRequestBodyDetail | undefined` result.
 */
const toRequestBodyDetail = (
  openApi: OpenApi,
  requestBody: RawRequestBody | undefined,
): DocsRequestBodyDetail | undefined => {
  if (!requestBody?.content) {
    return undefined
  }

  return {
    description: normalizeMarkdownText(requestBody.description),
    examples: collectDocsMediaExamples(requestBody.content, openApi, 'request'),
    mediaTypes: Object.keys(requestBody.content),
    required: requestBody.required ?? false,
  }
}

/**
 * Form body note for sdk documentation.
 * @param mediaType - Selected content type used to choose decoding, serialization or verification.
 * @returns The `string | undefined` result.
 */
const formBodyNote = (
  mediaType: string | null | undefined,
): string | undefined => {
  const normalizedMediaType = mediaType?.split(';')[0]?.trim().toLowerCase()

  if (normalizedMediaType === 'multipart/form-data') {
    return 'Pass a plain object for this form request. The SDK converts the object into `FormData` before sending the request.'
  }

  if (normalizedMediaType === 'application/x-www-form-urlencoded') {
    return 'Pass a plain object for this form request. The SDK converts the object into `URLSearchParams` before sending the request.'
  }

  return undefined
}

/**
 * Build form body note while retaining the sdk documentation conventions.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string[]` result.
 */
const renderFormBodyNote = (operation: Operation): string[] => {
  const note = formBodyNote(operation.parametersBody?.mediaType)
  return note ? [note, ''] : []
}

/**
 * To response details for sdk documentation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param responses - Declared response variants used for status, media and model selection.
 * @returns The `DocsResponseDetail[]` result.
 */
const toResponseDetails = (
  openApi: OpenApi,
  responses: Dictionary<RawResponse> | undefined,
): DocsResponseDetail[] =>
  Object.entries(responses ?? {}).map(([code, response]) => {
    const resolvedResponse = resolveResponse(openApi, response)
    return {
      description: normalizeMarkdownText(resolvedResponse.description),
      examples: collectDocsMediaExamples(
        resolvedResponse.content,
        openApi,
        'response',
      ),
      mediaTypes: Object.keys(resolvedResponse.content ?? {}),
      status: code,
    }
  })

/**
 * Operation title for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param rawOperation - Original operation definition before generator normalization.
 * @returns The `string` result.
 */
const operationTitle = (
  operation: Operation,
  rawOperation: RawOperation | undefined,
): string => rawOperation?.summary ?? operation.summary ?? operation.name

/**
 * Operation docs path for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param rawOperation - Original operation definition before generator normalization.
 * @returns The `string` result.
 */
const operationDocsPath = (
  operation: Operation,
  rawOperation: RawOperation | undefined,
): string => {
  const tag = rawOperation?.tags?.[0] ?? operation.service
  const operationSegment = operation.name

  return `docs/${slugifyDocsSegment(tag)}/${slugifyDocsSegment(operationSegment)}.md`
}

/**
 * Reference api root used by sdk documentation.
 */
const referenceApiRoot = 'docs/reference/(api)'

/**
 * Operation reference path for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param rawOperation - Original operation definition before generator normalization.
 * @returns The `string` result.
 */
const operationReferencePath = (
  operation: Operation,
  rawOperation: RawOperation | undefined,
): string => {
  const tag = rawOperation?.tags?.[0] ?? operation.service
  const operationSegment = operation.name

  return `${referenceApiRoot}/${slugifyDocsSegment(tag)}/${slugifyDocsSegment(operationSegment)}.mdx`
}

/**
 * Yaml scalar for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const yamlScalar = (value: unknown): string => {
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false'
  }

  const text = normalizeMarkdownText(String(value ?? ''))
  if (!text) {
    return '""'
  }

  // Text that starts with a digit or `-` may read back as a number, a date or a list.
  if (
    /^[A-Za-z_/][A-Za-z0-9_./ -]*$/.test(text) &&
    !/^(true|false|null)$/i.test(text)
  ) {
    return text
  }

  return JSON.stringify(text)
}

/**
 * Build frontmatter while retaining the sdk documentation conventions.
 * @param fields - Object or schema fields selected for emission.
 * @param nested - Nested model context retained while resolving the current schema.
 * @returns The `string[]` result.
 */
const renderFrontmatter = (
  fields: Record<string, unknown>,
  nested: Record<string, Record<string, unknown>> = {},
): string[] => {
  const lines = ['---']

  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === '') {
      return
    }

    lines.push(`${key}: ${yamlScalar(value)}`)
  })

  Object.entries(nested).forEach(([key, value]) => {
    /**
     * Entries for sdk documentation.
     */
    const entries = Object.entries(value).filter(
      ([, entryValue]) => entryValue !== undefined && entryValue !== '',
    )
    if (!entries.length) {
      return
    }

    lines.push(`${key}:`)
    entries.forEach(([entryKey, entryValue]) => {
      lines.push(`  ${entryKey}: ${yamlScalar(entryValue)}`)
    })
  })

  lines.push('---', '')
  return lines
}

/**
 * Extensionless docs link for sdk documentation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns The `string` result.
 */
const extensionlessDocsLink = (artifactPath: string): string =>
  artifactPath
    .replace(/^docs\/reference\//, '')
    .replace(/^\(api\)\//, '')
    .replace(/\.(mdx|md)$/, '')

/**
 * Build reference tree node while retaining the sdk documentation conventions.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @param type - Type representation used by this parser, compiler or emitter stage.
 * @returns The `ReferenceTreeNode` result.
 */
const createReferenceTreeNode = (
  name: string,
  type: 'file' | 'folder',
): ReferenceTreeNode => ({
  children: new Map(),
  name,
  type,
})

/**
 * Add reference tree path for sdk documentation.
 * @param root - Owning source or output root for path resolution.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @returns Completion after the synchronous state change or validation.
 */
const addReferenceTreePath = (
  root: ReferenceTreeNode,
  artifactPath: string,
): void => {
  const parts = artifactPath.split('/').filter(Boolean)
  let current = root

  parts.forEach((part, index) => {
    const type = index === parts.length - 1 ? 'file' : 'folder'
    const existing = current.children.get(part)
    const next = existing ?? createReferenceTreeNode(part, type)
    current.children.set(part, next)
    current = next
  })
}

/**
 * Build reference tree node while retaining the sdk documentation conventions.
 * @param node - Compiler or model node examined at the current traversal position.
 * @param depth - Current traversal depth used for recursion or structural bounds.
 * @returns The `string[]` result.
 */
const renderReferenceTreeNode = (
  node: ReferenceTreeNode,
  depth: number,
): string[] => {
  const indent = '  '.repeat(depth)

  if (node.type === 'file') {
    return [`${indent}- ${markdownInlineCode(node.name)}`]
  }

  const lines = [`${indent}- ${markdownInlineCode(`${node.name}/`)}`]

  /**
   * Children for sdk documentation.
   */
  const children = [...node.children.values()].sort((left, right) => {
    if (left.type !== right.type) {
      return left.type === 'folder' ? -1 : 1
    }

    return left.name.localeCompare(right.name)
  })

  children.forEach((child) => {
    lines.push(...renderReferenceTreeNode(child, depth + 1))
  })

  return lines
}

/**
 * Build reference reference tree while retaining the sdk documentation conventions.
 * @param operationDocs - Documentation identities and content for the selected operation.
 * @returns The `string[]` result.
 */
const renderReferenceReferenceTree = (
  operationDocs: readonly GeneratedSdkArtifactInput[],
): string[] => {
  const root = createReferenceTreeNode('root', 'folder')

  addReferenceTreePath(root, 'docs/reference/index.mdx')
  ;[...operationDocs]
    .sort((left, right) => left.path.localeCompare(right.path))
    .forEach((artifact) => addReferenceTreePath(root, artifact.path))

  return [
    ...[...root.children.values()].flatMap((node) =>
      renderReferenceTreeNode(node, 0),
    ),
    '',
  ]
}

/**
 * Build reference overview facts while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string[]` result.
 */
const renderReferenceOverviewFacts = ({
  operationCount,
  operationGroupCount,
  servers,
}: {
  /**
   * Operation count retained by the sdk documentation contract.
   */
  operationCount: number

  /**
   * Operation group count retained by the sdk documentation contract.
   */
  operationGroupCount: number

  /**
   * Servers retained by the sdk documentation contract.
   */
  servers: readonly string[]
}): string[] => [
  '## At a glance',
  '',
  '| Detail | Value |',
  '| --- | --- |',
  `| Operations | ${operationCount} |`,
  `| Resource groups | ${operationGroupCount || 1} |`,
  `| Servers | ${servers.length ? servers.map(markdownInlineCode).join(', ') : 'Not declared'} |`,
  '',
]

/**
 * Resolve security scheme count from the supplied sdk documentation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `number` result.
 */
const getSecuritySchemeCount = (openApi: OpenApi): number => {
  const sourceDocument = openApi as unknown as Record<string, unknown>
  const components = sourceDocument.components
  const securitySchemes =
    typeof components === 'object' &&
    components !== null &&
    !Array.isArray(components) &&
    typeof (components as Record<string, unknown>).securitySchemes ===
      'object' &&
    (components as Record<string, unknown>).securitySchemes !== null
      ? (components as Record<string, unknown>).securitySchemes
      : sourceDocument.securityDefinitions

  return typeof securitySchemes === 'object' &&
    securitySchemes !== null &&
    !Array.isArray(securitySchemes)
    ? Object.keys(securitySchemes).length
    : 0
}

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
 * Mermaid label for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const mermaidLabel = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/"/g, "'").replace(/\s+/g, ' ').trim()

/**
 * Sdk namespace label for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `string` result.
 */
const sdkNamespaceLabel = (operation: Operation): string => {
  const parts = getSdkMethodPath(operation).split('.')
  return parts.length > 1 ? `${parts.slice(0, -1).join('.')}.*` : 'sdk.*'
}

/**
 * Collect overview operation groups for sdk documentation.
 * @param operationDocs - Documentation identities and content for the selected operation.
 * @returns The `{ artifact: GeneratedSdkArtifactInput; operationCount: number; name: string; sdkNamespaces: string[]; }[]` result.
 */
const collectOverviewOperationGroups = (
  operationDocs: readonly {
    /**
     * Artifact retained by the sdk documentation contract.
     */
    artifact: GeneratedSdkArtifactInput

    /**
     * Operation retained by the sdk documentation contract.
     */
    operation: Operation
  }[],
): {
  /**
   * Artifact retained by the sdk documentation contract.
   */
  artifact: GeneratedSdkArtifactInput

  /**
   * Operation count retained by the sdk documentation contract.
   */
  operationCount: number

  /**
   * Name retained by the sdk documentation contract.
   */
  name: string

  /**
   * Sdk namespaces retained by the sdk documentation contract.
   */
  sdkNamespaces: string[]
}[] => {
  const grouped = new Map<
    string,
    {
      /**
       * Artifact retained by the sdk documentation contract.
       */
      artifact: GeneratedSdkArtifactInput

      /**
       * Operations retained by the sdk documentation contract.
       */
      operations: Operation[]
    }
  >()

  ;[...operationDocs]
    .sort((left, right) => {
      const serviceOrder = left.operation.service.localeCompare(
        right.operation.service,
      )

      return serviceOrder === 0
        ? left.artifact.path.localeCompare(right.artifact.path)
        : serviceOrder
    })
    .forEach(({ artifact, operation }) => {
      const group = grouped.get(operation.service) ?? {
        artifact,
        operations: [],
      }
      group.operations.push(operation)
      grouped.set(operation.service, group)
    })

  return [...grouped.entries()].map(([name, group]) => ({
    artifact: group.artifact,
    name,
    operationCount: group.operations.length,
    sdkNamespaces: [...new Set(group.operations.map(sdkNamespaceLabel))],
  }))
}

/**
 * Build reference generation flow while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string[]` result.
 */
const renderReferenceGenerationFlow = ({
  modelCount,
  operationCount,
  operationGroups,
  servers,
}: {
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
  operationGroups: ReturnType<typeof collectOverviewOperationGroups>

  /**
   * Servers retained by the sdk documentation contract.
   */
  servers: readonly string[]
}): string[] => {
  const visibleGroups = operationGroups.slice(0, 6)
  const hiddenGroupCount = Math.max(
    operationGroups.length - visibleGroups.length,
    0,
  )
  const lines = [
    '## How generation works',
    '',
    '```mermaid',
    'graph LR',
    '    contract["OpenAPI contract"] --> model["Parsed API model"]',
    `    model --> operations["${plural(operationCount, 'operation')}"]`,
    `    model --> schemas["${plural(modelCount, 'model type')}"]`,
    `    model --> servers["${servers.length ? plural(servers.length, 'server') : 'No servers declared'}"]`,
    '    model --> sdk["SDK package"]',
    '    model --> docs["API reference site"]',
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
      `    groups --> ${groupId}["${mermaidLabel(`${group.name} (${plural(group.operationCount, 'op')})`)}"]`,
      `    ${groupId} --> ${sdkId}["${mermaidLabel(namespaceLabel)}"]`,
      `    ${groupId} --> ${docsId}["${mermaidLabel(`${plural(group.operationCount, 'operation page')}`)}"]`,
    )
  })

  if (hiddenGroupCount) {
    lines.push(
      `    groups --> moreGroups["${plural(hiddenGroupCount, 'more group')}"]`,
    )
  }

  lines.push(
    '```',
    '',
    'The generator builds one parsed model from the OpenAPI contract, then uses that model to keep SDK namespaces, resource groups, and operation docs aligned.',
    '',
  )

  return lines
}

/**
 * Build reference user journey while retaining the sdk documentation conventions.
 * @returns The `string[]` result.
 */
const renderReferenceUserJourney = (): string[] => [
  '## User Journey',
  '',
  '```mermaid title="User Journey"',
  'journey',
  '    title From OpenAPI document to publishable docs',
  '    section Provide',
  '      Pass the OpenAPI document to Specemit: 5: User',
  '      Validate source and show feedback: 4: Generator',
  '    section Generate',
  '      Parse operations and schemas: 4: Generator',
  '      Generate typed SDK package: 5: Generator',
  '      Generate API reference pages: 5: Generator',
  '    section Review',
  '      Review overview and API reference: 5: User',
  '      Open diagram image for a clean view: 5: User',
  '```',
  '',
  'The user journey stays visible in the generated overview so reviewers can confirm the input, generation, and documentation review path without reading the raw Mermaid source.',
  '',
]

/**
 * Build reference generated resources while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string[]` result.
 */
const renderReferenceGeneratedResources = ({
  modelCount,
  operationCount,
  operationGroups,
  securitySchemeCount,
  servers,
}: {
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
  operationGroups: ReturnType<typeof collectOverviewOperationGroups>

  /**
   * Security scheme count retained by the sdk documentation contract.
   */
  securitySchemeCount: number

  /**
   * Servers retained by the sdk documentation contract.
   */
  servers: readonly string[]
}): string[] => {
  const resourceSummary = operationGroups
    .slice(0, 6)
    .map((group) => `${group.name} (${group.operationCount})`)
    .join(', ')
  const hiddenGroupCount = Math.max(operationGroups.length - 6, 0)
  const resourceGroups = `${resourceSummary || 'General'}${hiddenGroupCount ? `, +${hiddenGroupCount} more` : ''}`

  return [
    '## Generated resources',
    '',
    '| Surface | Generated for this API | Use it for |',
    '| --- | --- | --- |',
    `| SDK package | ${plural(operationGroups.length || 1, 'service module')} with ${plural(operationCount, 'typed method')} and ${plural(modelCount, 'model type')} | Import the generated client and call SDK namespaces that mirror the API resources. |`,
    `| API reference pages | 1 overview, ${plural(operationGroups.length || 1, 'resource group')}, and ${plural(operationCount, 'operation page')} | Publish the docs site or review individual operation pages before release. |`,
    `| Resource map | ${markdownEscape(resourceGroups)} | See how OpenAPI tags/services become SDK namespaces and docs sections. |`,
    `| Runtime context | ${servers.length ? servers.map(markdownInlineCode).join(', ') : 'No servers declared'}; ${securitySchemeCount ? plural(securitySchemeCount, 'auth scheme') : 'no auth schemes declared'} | Confirm base URLs and auth expectations before integrating. |`,
    `| Examples and schemas | SDK usage snippets, request bodies, responses, and media types where available | Copy working calls and understand payload shapes without leaving the docs. |`,
    '',
  ]
}

/**
 * Build reference api reference while retaining the sdk documentation conventions.
 * @param operationDocs - Documentation identities and content for the selected operation.
 * @returns The `string[]` result.
 */
const renderReferenceApiReference = (
  operationDocs: readonly {
    /**
     * Artifact retained by the sdk documentation contract.
     */
    artifact: GeneratedSdkArtifactInput

    /**
     * Operation retained by the sdk documentation contract.
     */
    operation: Operation
  }[],
): string[] => {
  const lines = ['## API Reference', '']
  const grouped = new Map<
    string,
    {
      /**
       * Artifact retained by the sdk documentation contract.
       */
      artifact: GeneratedSdkArtifactInput

      /**
       * Operation retained by the sdk documentation contract.
       */
      operation: Operation
    }[]
  >()

  ;[...operationDocs]
    .sort((left, right) => {
      const serviceOrder = left.operation.service.localeCompare(
        right.operation.service,
      )

      return serviceOrder === 0
        ? left.artifact.path.localeCompare(right.artifact.path)
        : serviceOrder
    })
    .forEach((entry) => {
      const group = grouped.get(entry.operation.service) ?? []
      group.push(entry)
      grouped.set(entry.operation.service, group)
    })

  grouped.forEach((entries, serviceName) => {
    lines.push(`### ${serviceName}`, '')
    lines.push('| Operation | Endpoint | SDK Method |')
    lines.push('| --- | --- | --- |')
    entries.forEach(({ artifact, operation }) => {
      const label = markdownEscape(operation.summary ?? operation.name)
      lines.push(
        `| [${label}](${extensionlessDocsLink(artifact.path)}) | ${markdownInlineCode(`${operation.method} ${operation.path}`)} | ${markdownInlineCode(getSdkMethodPath(operation))} |`,
      )
    })
    lines.push('')
  })

  return lines
}

/**
 * Build reference next reads while retaining the sdk documentation conventions.
 * @param operationDocs - Documentation identities and content for the selected operation.
 * @returns The `string[]` result.
 */
const renderReferenceNextReads = (
  operationDocs: readonly {
    /**
     * Artifact retained by the sdk documentation contract.
     */
    artifact: GeneratedSdkArtifactInput

    /**
     * Operation retained by the sdk documentation contract.
     */
    operation: Operation
  }[],
): string[] => {
  const lines = ['## What to read next', '']
  const firstByService = new Map<
    string,
    {
      /**
       * Artifact retained by the sdk documentation contract.
       */
      artifact: GeneratedSdkArtifactInput

      /**
       * Operation retained by the sdk documentation contract.
       */
      operation: Operation
    }
  >()

  ;[...operationDocs]
    .sort((left, right) => {
      const serviceOrder = left.operation.service.localeCompare(
        right.operation.service,
      )

      return serviceOrder === 0
        ? left.artifact.path.localeCompare(right.artifact.path)
        : serviceOrder
    })
    .forEach((entry) => {
      if (!firstByService.has(entry.operation.service)) {
        firstByService.set(entry.operation.service, entry)
      }
    })

  lines.push(
    'Start with a resource group, then open the operation page that matches the SDK method you want to call.',
    '',
  )
  ;[...firstByService.values()]
    .slice(0, 6)
    .forEach(({ artifact, operation }) => {
      const label = markdownEscape(operation.summary ?? operation.name)
      lines.push(
        `- [${label}](${extensionlessDocsLink(artifact.path)}) - ${markdownInlineCode(getSdkMethodPath(operation))}`,
      )
    })

  if (operationDocs.length > firstByService.size) {
    lines.push(
      '- Use the API Reference section above to browse every generated operation by resource group.',
    )
  }

  return [...lines, '']
}

/**
 * Meta artifact for sdk documentation.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @param meta - Documentation navigation or artifact metadata for this entry.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const metaArtifact = (
  artifactPath: string,
  meta: {
    /**
     * Description retained by the sdk documentation contract.
     */
    description?: string | undefined

    /**
     * Pages retained by the sdk documentation contract.
     */
    pages: string[]

    /**
     * Title retained by the sdk documentation contract.
     */
    title?: string | undefined
  },
): GeneratedSdkArtifactInput => ({
  content: `${JSON.stringify(
    {
      ...(meta.title ? { title: meta.title } : {}),
      ...(meta.description ? { description: meta.description } : {}),
      pages: meta.pages,
    },
    null,
    2,
  )}\n`,
  kind: 'documentation',
  path: artifactPath,
  publishable: false,
})

/**
 * Build sdk usage while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string[]` result.
 */
const renderSdkUsage = (
  openApi: OpenApi,
  operation: Operation,
  config: Pick<SdkRenderOptions, 'name' | 'output'>,
): string[] => {
  /**
   * Example lines for sdk documentation.
   */
  const exampleLines = createOperationExampleComment({
    config,
    openApi,
    operation,
  }).filter((line) => line !== '@example' && line !== '```ts' && line !== '```')

  if (!exampleLines.length) {
    return []
  }

  return [
    '## SDK Usage',
    '',
    '```ts title="SDK usage"',
    ...exampleLines,
    '```',
    '',
  ]
}

/**
 * Build operation doc while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createOperationDoc = ({
  config,
  openApi,
  operation,
  rawEntry,
}: {
  /**
   * Config retained by the sdk documentation contract.
   */
  config: Pick<SdkRenderOptions, 'name' | 'output'>

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi

  /**
   * Operation retained by the sdk documentation contract.
   */
  operation: Operation

  /**
   * Raw entry retained by the sdk documentation contract.
   */
  rawEntry: RawOperationEntry | undefined
}): GeneratedSdkArtifactInput => {
  const rawOperation = rawEntry?.operation
  const title = operationTitle(operation, rawOperation)
  const description = normalizeMarkdownText(
    rawOperation?.description ?? operation.description,
  )
  const sdkMethodPath = getSdkMethodPath(operation)
  const tag = rawOperation?.tags?.[0] ?? operation.service
  const endpoint: DocsEndpointDetail = {
    method: operation.method,
    path: operation.path,
    sdkMethod: sdkMethodPath,
    tag,
  }
  const parameterDetails = toParameterDetails(
    openApi,
    rawOperation?.parameters ?? [],
  )
  const requestBodyDetail = toRequestBodyDetail(
    openApi,
    rawOperation?.requestBody,
  )
  const responseDetails = toResponseDetails(openApi, rawOperation?.responses)
  const lines = [
    `# ${title}`,
    '',
    ...renderEndpointSummary(endpoint),
    ...renderSdkUsage(openApi, operation, config),
  ]

  if (description) {
    lines.push(description, '')
  }

  lines.push(
    ...renderSecurity(rawOperation, openApi),
    ...renderParameterGroups(parameterDetails),
    ...renderFormBodyNote(operation),
    ...renderRequestBodyDetail(requestBodyDetail),
    ...renderResponseGroups(responseDetails),
  )

  return {
    content: `${lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()}\n`,
    kind: 'documentation',
    path: operationDocsPath(operation, rawOperation),
    publishable: false,
    sourceLocations: [
      {
        kind: 'operation',
        operationId: operation.name,
        operationName: operation.name,
        pointer: operationPointer(operation.path, operation.method),
      },
    ],
  }
}

/**
 * Build reference operation doc while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createReferenceOperationDoc = ({
  config,
  openApi,
  operation,
  rawEntry,
}: {
  /**
   * Config retained by the sdk documentation contract.
   */
  config: Pick<SdkRenderOptions, 'name' | 'output'>

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi

  /**
   * Operation retained by the sdk documentation contract.
   */
  operation: Operation

  /**
   * Raw entry retained by the sdk documentation contract.
   */
  rawEntry: RawOperationEntry | undefined
}): GeneratedSdkArtifactInput => {
  const rawOperation = rawEntry?.operation
  const title = operationTitle(operation, rawOperation)
  const description = normalizeMarkdownText(
    rawOperation?.description ?? operation.description,
  )
  const tag = rawOperation?.tags?.[0] ?? operation.service
  const artifactPath = operationReferencePath(operation, rawOperation)
  const sdkMethodPath = getSdkMethodPath(operation)
  const endpoint: DocsEndpointDetail = {
    method: operation.method,
    path: operation.path,
    sdkMethod: sdkMethodPath,
    tag,
  }
  const parameterDetails = toParameterDetails(
    openApi,
    rawOperation?.parameters ?? [],
  )
  const requestBodyDetail = toRequestBodyDetail(
    openApi,
    rawOperation?.requestBody,
  )
  const responseDetails = toResponseDetails(openApi, rawOperation?.responses)
  const lines = [
    ...renderFrontmatter(
      {
        title,
        description,
        full: true,
      },
      {
        _openapi: {
          method: operation.method,
          path: operation.path,
          operationId: operation.name,
          sdkMethod: sdkMethodPath,
          tag,
        },
      },
    ),
    `# ${title}`,
    '',
    ...renderEndpointSummary(endpoint),
    ...renderSdkUsage(openApi, operation, config),
  ]

  if (description) {
    lines.push(description, '')
  }

  lines.push(
    ...renderSecurity(rawOperation, openApi),
    ...renderParameterGroups(parameterDetails),
    ...renderFormBodyNote(operation),
    ...renderRequestBodyDetail(requestBodyDetail),
    ...renderResponseGroups(responseDetails),
  )

  return {
    content: escapeMdx(
      `${lines
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()}\n`,
    ),
    kind: 'documentation',
    path: artifactPath,
    publishable: false,
    sourceLocations: [
      {
        kind: 'operation',
        operationId: operation.name,
        operationName: operation.name,
        pointer: operationPointer(operation.path, operation.method),
      },
    ],
  }
}

/**
 * Tag docs path for sdk documentation.
 * @param tagName - Source tag used to group service operations.
 * @returns The `string` result.
 */
const tagDocsPath = (tagName: string): string =>
  `docs/${slugifyDocsSegment(tagName)}.md`

/**
 * Build tag doc while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createTagDoc = ({
  description,
  operationDocs,
  tagName,
}: {
  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Operation docs retained by the sdk documentation contract.
   */
  operationDocs: readonly {
    /**
     * Artifact retained by the sdk documentation contract.
     */
    artifact: GeneratedSdkArtifactInput

    /**
     * Operation retained by the sdk documentation contract.
     */
    operation: Operation
  }[]

  /**
   * Tag name retained by the sdk documentation contract.
   */
  tagName: string
}): GeneratedSdkArtifactInput => {
  const lines = [`# ${tagName}`, '']
  const normalizedDescription = normalizeMarkdownText(description)
  if (normalizedDescription) {
    lines.push(normalizedDescription, '')
  }

  lines.push('## Operations', '')
  operationDocs.forEach(({ artifact, operation }) => {
    lines.push(
      `- [${operation.summary ?? operation.name}](${artifact.path.replace(`docs/${slugifyDocsSegment(tagName)}/`, '')}) - ${markdownInlineCode(getSdkMethodPath(operation))}`,
    )
  })

  return {
    content: `${lines.join('\n').trim()}\n`,
    kind: 'documentation',
    path: tagDocsPath(tagName),
    publishable: false,
    sourceLocations: operationDocs.flatMap(({ operation }) => [
      {
        kind: 'operation' as const,
        operationId: operation.name,
        operationName: operation.name,
        pointer: operationPointer(operation.path, operation.method),
      },
    ]),
  }
}

/**
 * Build overview doc while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createOverviewDoc = ({
  client,
  config,
  openApi,
  operationDocs,
}: {
  /**
   * Client retained by the sdk documentation contract.
   */
  client: Client

  /**
   * Config retained by the sdk documentation contract.
   */
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi

  /**
   * Operation docs retained by the sdk documentation contract.
   */
  operationDocs: readonly GeneratedSdkArtifactInput[]
}): GeneratedSdkArtifactInput => {
  const lines = [`# ${openApi.info.title}`, '']
  const summary = normalizeMarkdownText(
    (
      openApi.info as {
        /**
         * Summary retained by the sdk documentation contract.
         */
        summary?: string
      }
    ).summary,
  )
  const description = normalizeMarkdownText(openApi.info.description)

  if (summary) {
    lines.push(summary, '')
  }
  if (description) {
    lines.push(description, '')
  }

  const servers = getServers(openApi)
  const operationGroups = new Set(
    client.services.map((service) => service.name),
  )
  const readiness = {
    authSchemeCount: getSecuritySchemeCount(openApi),
    modelCount: client.models.length,
    operationCount: operationDocs.length,
    resourceGroupCount: operationGroups.size,
    serverCount: servers.length,
  }
  if (servers.length) {
    lines.push('## Servers', '')
    servers.forEach((server) => {
      lines.push(`- ${server}`)
    })
    lines.push('')
  }

  lines.push(...renderStartHere(createStartHereItems()))
  lines.push(...renderReadinessSummary(readiness))
  lines.push(...renderSecurity(undefined, openApi))
  lines.push(...renderAuthSetup(openApi, config))
  lines.push(...renderSdkRequestConfiguration(openApi, config, client))

  lines.push('## Operation Groups', '')
  client.services.forEach((service) => {
    lines.push(`- [${service.name}](${slugifyDocsSegment(service.name)}.md)`)
  })

  lines.push('', '## Operations', '')
  operationDocs.forEach((doc) => {
    /**
     * Operation for sdk documentation.
     */
    const operation = client.services
      .flatMap((service) => service.operations)
      .find((candidate) =>
        doc.path.endsWith(`${slugifyDocsSegment(candidate.name)}.md`),
      )
    const label =
      operation?.summary ?? operation?.name ?? path.basename(doc.path)
    lines.push(`- [${label}](${doc.path.replace(/^docs\//, '')})`)
  })

  return {
    content: `${lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()}\n`,
    kind: 'documentation',
    path: 'docs/overview.md',
    publishable: false,
  }
}

/**
 * Build reference overview doc while retaining the sdk documentation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createReferenceOverviewDoc = ({
  client,
  config,
  openApi,
  operationDocs,
}: {
  /**
   * Client retained by the sdk documentation contract.
   */
  client: Client

  /**
   * Config retained by the sdk documentation contract.
   */
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>

  /**
   * Open api retained by the sdk documentation contract.
   */
  openApi: OpenApi

  /**
   * Operation docs retained by the sdk documentation contract.
   */
  operationDocs: readonly {
    /**
     * Artifact retained by the sdk documentation contract.
     */
    artifact: GeneratedSdkArtifactInput

    /**
     * Operation retained by the sdk documentation contract.
     */
    operation: Operation
  }[]
}): GeneratedSdkArtifactInput => {
  const summary = normalizeMarkdownText(
    (
      openApi.info as {
        /**
         * Summary retained by the sdk documentation contract.
         */
        summary?: string
      }
    ).summary,
  )
  const description = normalizeMarkdownText(openApi.info.description)
  const servers = getServers(openApi)
  const operationGroups = new Set(
    operationDocs.map(({ operation }) => operation.service),
  )
  const overviewOperationGroups = collectOverviewOperationGroups(operationDocs)
  const securitySchemeCount = getSecuritySchemeCount(openApi)
  const readiness = {
    authSchemeCount: securitySchemeCount,
    modelCount: client.models.length,
    operationCount: operationDocs.length,
    resourceGroupCount: operationGroups.size,
    serverCount: servers.length,
  }
  const lines = [
    ...renderFrontmatter({
      title: openApi.info.title,
      description: summary || description,
    }),
    `> API reference ready: ${operationDocs.length} operations${openApi.info.version ? ` of API version ${openApi.info.version}` : ''} were converted from OpenAPI into API reference pages with SDK examples, request schemas, and response examples.`,
    '',
    `# ${openApi.info.title}`,
    '',
  ]

  if (summary) {
    lines.push(summary, '')
  }
  if (description) {
    lines.push(description, '')
  }

  lines.push(
    ...renderReferenceOverviewFacts({
      operationCount: operationDocs.length,
      operationGroupCount: operationGroups.size,
      servers,
    }),
  )

  lines.push(...renderStartHere(createStartHereItems()))
  lines.push(...renderReadinessSummary(readiness))

  lines.push(
    ...renderReferenceGenerationFlow({
      modelCount: client.models.length,
      operationCount: operationDocs.length,
      operationGroups: overviewOperationGroups,
      servers,
    }),
  )

  lines.push(...renderReferenceUserJourney())

  lines.push(
    ...renderReferenceGeneratedResources({
      modelCount: client.models.length,
      operationCount: operationDocs.length,
      operationGroups: overviewOperationGroups,
      securitySchemeCount,
      servers,
    }),
  )

  lines.push(...renderAuthSetup(openApi, config))
  lines.push(...renderSdkRequestConfiguration(openApi, config, client))

  lines.push(
    '## Reference File Tree',
    '',
    `Generated docs include ${operationDocs.length} operation pages across ${operationGroups.size || 1} resource groups. Use the file tree to review the publishable API reference structure.`,
    '',
    ...renderReferenceReferenceTree(
      operationDocs.map(({ artifact }) => artifact),
    ),
  )

  lines.push(...renderReferenceApiReference(operationDocs))
  lines.push(...renderReferenceNextReads(operationDocs))

  return {
    content: escapeMdx(
      `${lines
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()}\n`,
    ),
    kind: 'documentation',
    path: 'docs/reference/index.mdx',
    publishable: false,
  }
}

/**
 * Build sdk configuration doc while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param client - Parsed client whose operations supply the example call.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createSdkConfigurationDoc = (
  openApi: OpenApi,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>,
  client: Client,
): GeneratedSdkArtifactInput => {
  const lines = [
    '# SDK Overview',
    '',
    ...renderAuthSetup(openApi, config),
    ...renderSdkRequestConfiguration(openApi, config, client),
  ]

  return {
    content: `${lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()}\n`,
    kind: 'documentation',
    path: 'docs/sdk-configuration.md',
    publishable: false,
  }
}

/**
 * Build reference sdk configuration doc while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param client - Parsed client whose operations supply the example call.
 * @returns The `GeneratedSdkArtifactInput` result.
 */
const createReferenceSdkConfigurationDoc = (
  openApi: OpenApi,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>,
  client: Client,
): GeneratedSdkArtifactInput => {
  const lines = [
    ...renderFrontmatter({
      title: 'SDK Overview',
      description:
        'Configure authentication, headers, cookies, and raw SDK requests.',
    }),
    '# SDK Overview',
    '',
    ...renderAuthSetup(openApi, config),
    ...renderSdkRequestConfiguration(openApi, config, client),
  ]

  return {
    content: escapeMdx(
      `${lines
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()}\n`,
    ),
    kind: 'documentation',
    path: 'docs/reference/sdk-configuration.mdx',
    publishable: false,
  }
}

/**
 * Build reference meta artifacts while retaining the sdk documentation conventions.
 * @param operationDocs - Documentation identities and content for the selected operation.
 * @returns The `GeneratedSdkArtifactInput[]` result.
 */
const createReferenceMetaArtifacts = (
  operationDocs: readonly {
    /**
     * Artifact retained by the sdk documentation contract.
     */
    artifact: GeneratedSdkArtifactInput

    /**
     * Description retained by the sdk documentation contract.
     */
    description?: string | undefined

    /**
     * Tag name retained by the sdk documentation contract.
     */
    tagName: string
  }[],
): GeneratedSdkArtifactInput[] => {
  const docsByTag = new Map<
    string,
    {
      /**
       * Description retained by the sdk documentation contract.
       */
      description?: string | undefined

      /**
       * Docs retained by the sdk documentation contract.
       */
      docs: GeneratedSdkArtifactInput[]

      /**
       * Slug retained by the sdk documentation contract.
       */
      slug: string
    }
  >()

  operationDocs.forEach(({ artifact, description, tagName }) => {
    const slug = slugifyDocsSegment(tagName)
    const existing = docsByTag.get(tagName)
    docsByTag.set(tagName, {
      description: existing?.description ?? normalizeMarkdownText(description),
      docs: [...(existing?.docs ?? []), artifact],
      slug,
    })
  })

  /**
   * Sorted tags for sdk documentation.
   */
  const sortedTags = [...docsByTag.entries()].sort(([left], [right]) =>
    left.localeCompare(right),
  )

  /**
   * Tag meta artifacts for sdk documentation.
   */
  const tagMetaArtifacts = sortedTags.map(([tagName, tagDocs]) =>
    metaArtifact(`${referenceApiRoot}/${tagDocs.slug}/meta.json`, {
      description: tagDocs.description,
      pages: [...tagDocs.docs]
        .sort((left, right) => left.path.localeCompare(right.path))
        .map((artifact) =>
          path.basename(artifact.path, path.extname(artifact.path)),
        ),
      title: tagName,
    }),
  )

  return [
    metaArtifact('docs/reference/meta.json', {
      pages: ['index', 'sdk-configuration', '---API Reference---', '...(api)'],
    }),
    metaArtifact(`${referenceApiRoot}/meta.json`, {
      pages: sortedTags.map(([, tagDocs]) => tagDocs.slug),
    }),
    ...tagMetaArtifacts,
  ]
}

/**
 * Build documentation artifacts while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `GeneratedSdkArtifactInput[]` result.
 */
export const createDocumentationArtifacts = (
  openApi: OpenApi,
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>,
): GeneratedSdkArtifactInput[] => {
  const operationLookup = buildOperationLookup(openApi)

  /**
   * Operations for sdk documentation.
   */
  const operations = client.services.flatMap((service) => service.operations)
  const tagDescriptions = new Map(
    (openApi.tags ?? []).map((tag) => [tag.name, tag.description]),
  )
  const resolveTag = createDocsTagResolver(
    (openApi.tags ?? []).map((tag) => tag.name),
  )

  /**
   * Operation docs for sdk documentation.
   */
  const operationDocs = operations.map((operation) => {
    const rawEntry = operationLookup.get(
      operationKey(operation.method, operation.path),
    )

    return {
      artifact: createOperationDoc({
        config,
        openApi,
        operation,
        rawEntry,
      }),
      operation,
      tagName: resolveTag(rawEntry?.operation.tags?.[0] ?? operation.service),
    }
  })

  /**
   * Reference operation docs for sdk documentation.
   */
  const referenceOperationDocs = operations.map((operation) => {
    const rawEntry = operationLookup.get(
      operationKey(operation.method, operation.path),
    )
    const tagName = resolveTag(
      rawEntry?.operation.tags?.[0] ?? operation.service,
    )

    return {
      artifact: createReferenceOperationDoc({
        config,
        openApi,
        operation,
        rawEntry,
      }),
      description: tagDescriptions.get(tagName),
      operation,
      tagName,
    }
  })

  /**
   * Tag names for sdk documentation.
   */
  const tagNames = [
    ...new Set(operationDocs.map(({ tagName }) => tagName)),
  ].sort((left, right) => left.localeCompare(right))

  /**
   * Tag docs for sdk documentation.
   */
  const tagDocs = tagNames.map((tagName) =>
    createTagDoc({
      description: tagDescriptions.get(tagName),
      operationDocs: operationDocs.filter((doc) => doc.tagName === tagName),
      tagName,
    }),
  )

  return [
    createSdkConfigurationDoc(openApi, config, client),
    createReferenceSdkConfigurationDoc(openApi, config, client),
    createOverviewDoc({
      client,
      config,
      openApi,
      operationDocs: operationDocs.map(({ artifact }) => artifact),
    }),
    createReferenceOverviewDoc({
      client,
      config,
      openApi,
      operationDocs: referenceOperationDocs.map(({ artifact, operation }) => ({
        artifact,
        operation,
      })),
    }),
    ...createReferenceMetaArtifacts(
      referenceOperationDocs.map(({ artifact, description, tagName }) => ({
        artifact,
        description,
        tagName,
      })),
    ),
    ...tagDocs,
    ...operationDocs.map(({ artifact }) => artifact),
    ...referenceOperationDocs.map(({ artifact }) => artifact),
  ]
}

/**
 * Add operation ids for sdk documentation.
 * @param index - Zero-based position in the current ordered collection.
 * @param artifactPath - Relative artifact path used for manifest identity and lookup.
 * @param operationIds - Source operation identifiers retained for diagnostics and provenance.
 * @returns Completion after the synchronous state change or validation.
 */
const addOperationIds = (
  index: Map<string, string[]>,
  artifactPath: string,
  operationIds: readonly string[],
): void => {
  const existing = index.get(artifactPath) ?? []
  index.set(artifactPath, [...new Set([...existing, ...operationIds])])
}

/**
 * Operation id for docs for sdk documentation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param _rawEntry - Original declaration retained by the callback contract.
 * @returns The `string` result.
 */
const operationIdForDocs = (
  operation: Operation,
  _rawEntry: RawOperationEntry | undefined,
): string => operation.name

/**
 * Build documentation source operation index while retaining the sdk documentation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @returns The `Map<string, string[]>` result.
 */
export const createDocumentationSourceOperationIndex = (
  openApi: OpenApi,
  client: Client,
): Map<string, string[]> => {
  const operationLookup = buildOperationLookup(openApi)

  /**
   * Operations for sdk documentation.
   */
  const operations = client.services.flatMap((service) => service.operations)
  const index = new Map<string, string[]>()
  const resolveTag = createDocsTagResolver(
    (openApi.tags ?? []).map((tag) => tag.name),
  )

  /**
   * Operation docs for sdk documentation.
   */
  const operationDocs = operations.map((operation) => {
    const rawEntry = operationLookup.get(
      operationKey(operation.method, operation.path),
    )
    const tagName = resolveTag(
      rawEntry?.operation.tags?.[0] ?? operation.service,
    )
    const operationId = operationIdForDocs(operation, rawEntry)
    const standardPath = operationDocsPath(operation, rawEntry?.operation)
    const referencePath = operationReferencePath(operation, rawEntry?.operation)

    addOperationIds(index, standardPath, [operationId])
    addOperationIds(index, referencePath, [operationId])

    return {
      referencePath,
      operationId,
      standardPath,
      tagName,
    }
  })

  /**
   * All operation ids for sdk documentation.
   */
  const allOperationIds = operationDocs.map(
    (operation) => operation.operationId,
  )
  addOperationIds(index, 'docs/overview.md', allOperationIds)
  addOperationIds(index, 'docs/reference/index.mdx', allOperationIds)
  addOperationIds(index, 'docs/reference/meta.json', allOperationIds)
  addOperationIds(index, `${referenceApiRoot}/meta.json`, allOperationIds)
  ;[...new Set(operationDocs.map((operation) => operation.tagName))].forEach(
    (tagName) => {
      /**
       * Tag operation ids for sdk documentation.
       */
      const tagOperationIds = operationDocs
        .filter((operation) => operation.tagName === tagName)
        .map((operation) => operation.operationId)
      addOperationIds(index, tagDocsPath(tagName), tagOperationIds)
      addOperationIds(
        index,
        `${referenceApiRoot}/${slugifyDocsSegment(tagName)}/meta.json`,
        tagOperationIds,
      )
    },
  )

  return index
}
