import type {
  DocsEndpointDetail,
  DocsParameterDetail,
  DocsRequestBodyDetail,
  DocsResponseDetail,
  DocsReadinessSummary,
  DocsStartHereItem,
  DocsParameterGroups,
  DocsResponseGroups,
} from './content.types'
export type {
  DocsEndpointDetail,
  DocsParameterDetail,
  DocsRequestBodyDetail,
  DocsResponseDetail,
  DocsReadinessSummary,
  DocsStartHereItem,
  DocsParameterGroups,
  DocsResponseGroups,
} from './content.types'
import type {
  DocsExample,
  DocsMediaExample,
} from '@specemit/sdk-generator-shared/generator/generate/docs/examples'
import {
  formatMarkdownExample,
  markdownEscape,
  markdownInlineCode,
  normalizeMarkdownText,
} from '@specemit/sdk-generator-shared/generator/generate/docs/markdown'

/**
 * Test success status under the sdk documentation contract.
 * @param status - Status selecting the transition or output branch.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isSuccessStatus = (status: string): boolean =>
  status === 'default' ? false : /^(2\d\d|2XX)$/i.test(status)

/**
 * Test empty status under the sdk documentation contract.
 * @param status - Status selecting the transition or output branch.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isEmptyStatus = (status: string): boolean =>
  status === '204' || status === '205' || status === '304'

/**
 * Group docs parameters for sdk documentation.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `DocsParameterGroups` result.
 */
export const groupDocsParameters = (
  parameters: readonly DocsParameterDetail[],
): DocsParameterGroups => ({
  optional: parameters.filter((parameter) => !parameter.required),
  required: parameters.filter((parameter) => parameter.required),
})

/**
 * Group docs responses for sdk documentation.
 * @param responses - Declared response variants used for status, media and model selection.
 * @returns The `DocsResponseGroups` result.
 */
export const groupDocsResponses = (
  responses: readonly DocsResponseDetail[],
): DocsResponseGroups => ({
  empty: responses.filter((response) => isEmptyStatus(response.status)),
  errors: responses.filter((response) => !isSuccessStatus(response.status)),
  success: responses.filter((response) => isSuccessStatus(response.status)),
})

/**
 * Build start here items while retaining the sdk documentation conventions.
 * @returns The `DocsStartHereItem[]` result.
 */
export const createStartHereItems = (): DocsStartHereItem[] => [
  {
    description:
      'Set base URL, authentication, headers, cookies, and logging before making calls.',
    path: 'sdk-configuration',
    title: 'Configure SDK setup',
  },
  {
    description:
      'Find the resource group that matches the backend domain you are integrating.',
    path: '#api-reference',
    title: 'Choose a resource group',
  },
  {
    description:
      'Open the operation page and copy the typed SDK usage snippet.',
    path: '#what-to-read-next',
    title: 'Call a typed operation',
  },
]

/**
 * Build start here while retaining the sdk documentation conventions.
 * @param items - Input collection whose members are selected or transformed by this helper.
 * @returns The `string[]` result.
 */
export const renderStartHere = (items = createStartHereItems()): string[] => [
  '## Start here',
  '',
  ...items.map((item, index) => {
    if (item.title === 'Configure SDK setup') {
      return `${index + 1}. Configure the SDK client in [SDK setup](sdk-configuration).`
    }
    if (item.title === 'Choose a resource group') {
      return `${index + 1}. Choose a resource group in [API Reference](#api-reference).`
    }
    return `${index + 1}. Open an operation page from [What to read next](#what-to-read-next).`
  }),
  '',
]

/**
 * Build readiness summary while retaining the sdk documentation conventions.
 * @param readiness - Explicit synchronization signal indicating the owned child is ready.
 * @returns The `string[]` result.
 */
export const renderReadinessSummary = (
  readiness: DocsReadinessSummary,
): string[] => [
  '## API readiness',
  '',
  '| Signal | Status |',
  '| --- | --- |',
  `| Operations | ${readiness.operationCount} generated operation page${readiness.operationCount === 1 ? '' : 's'} |`,
  `| Resource groups | ${readiness.resourceGroupCount || 1} SDK/doc section${readiness.resourceGroupCount === 1 ? '' : 's'} |`,
  `| Models | ${readiness.modelCount} generated model type${readiness.modelCount === 1 ? '' : 's'} |`,
  `| Servers | ${readiness.serverCount ? `${readiness.serverCount} declared` : 'Not declared'} |`,
  `| Authentication | ${readiness.authSchemeCount ? `${readiness.authSchemeCount} scheme${readiness.authSchemeCount === 1 ? '' : 's'} declared` : 'No schemes declared'} |`,
  '',
]

/**
 * Build endpoint summary while retaining the sdk documentation conventions.
 * @param endpoint - Fixture API endpoint used by this verification.
 * @returns The `string[]` result.
 */
export const renderEndpointSummary = (
  endpoint: DocsEndpointDetail,
): string[] => [
  '## Endpoint',
  '',
  '| Method | Path | SDK method | Resource group |',
  '| --- | --- | --- | --- |',
  `| ${markdownInlineCode(endpoint.method)} | ${markdownInlineCode(endpoint.path)} | ${markdownInlineCode(endpoint.sdkMethod)} | ${markdownEscape(endpoint.tag)} |`,
  '',
]

/**
 * Example value for sdk documentation.
 * @param examples - Source examples retained for documentation and request samples.
 * @returns The `string` result.
 */
const exampleValue = (examples: readonly DocsExample[] | undefined): string => {
  const example = examples?.[0]
  return example ? JSON.stringify(example.value) : ''
}

/**
 * Build parameter table while retaining the sdk documentation conventions.
 * @param title - Human-readable label retained in generated documentation or metadata.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `string[]` result.
 */
const renderParameterTable = (
  title: string,
  parameters: readonly DocsParameterDetail[],
): string[] => {
  if (!parameters.length) {
    return []
  }

  return [
    `### ${title}`,
    '',
    '| Name | In | Required | Description | Example |',
    '| --- | --- | --- | --- | --- |',
    ...parameters.map((parameter) =>
      [
        markdownInlineCode(parameter.name),
        markdownEscape(parameter.in),
        parameter.required ? 'yes' : 'no',
        markdownEscape(normalizeMarkdownText(parameter.description)),
        markdownEscape(exampleValue(parameter.examples)),
      ]
        .join(' | ')
        .replace(/^/, '| ')
        .replace(/$/, ' |'),
    ),
    '',
  ]
}

/**
 * Build parameter groups while retaining the sdk documentation conventions.
 * @param parameters - Parameter declarations or parsed values used to construct the operation.
 * @returns The `string[]` result.
 */
export const renderParameterGroups = (
  parameters: readonly DocsParameterDetail[],
): string[] => {
  if (!parameters.length) {
    return []
  }

  const groups = groupDocsParameters(parameters)
  return [
    '## Parameters',
    '',
    ...renderParameterTable('Required parameters', groups.required),
    ...renderParameterTable('Optional parameters', groups.optional),
  ]
}

/**
 * Build example while retaining the sdk documentation conventions.
 * @param example - Selected source example to normalize or render.
 * @returns The `string[]` result.
 */
const renderExample = (example: DocsExample | DocsMediaExample): string[] => {
  const lines: string[] = []
  const labels = [
    'mediaType' in example
      ? `Media type: ${markdownInlineCode(example.mediaType)}`
      : undefined,
    example.name ? `Example: ${markdownEscape(example.name)}` : undefined,
    example.summary ? markdownEscape(example.summary) : undefined,
    `Example source: ${example.source}.`,
  ].filter(Boolean)

  if (labels.length) {
    lines.push(...(labels as string[]))
  }

  const formatted = formatMarkdownExample(example.value)
  if (formatted) {
    lines.push(formatted)
  }

  return lines
}

/**
 * Build request body detail while retaining the sdk documentation conventions.
 * @param requestBody - Declared request body and media variants for this operation.
 * @returns The `string[]` result.
 */
export const renderRequestBodyDetail = (
  requestBody: DocsRequestBodyDetail | undefined,
): string[] => {
  if (!requestBody) {
    return ['## Request Body', '', 'No request body required.', '']
  }

  const lines = ['## Request Body', '']
  if (requestBody.description) {
    lines.push(markdownEscape(requestBody.description), '')
  }

  lines.push(
    requestBody.required ? 'Body is required.' : 'Body is optional.',
    '',
  )

  if (requestBody.mediaTypes.length) {
    lines.push(
      `Media types: ${requestBody.mediaTypes.map(markdownInlineCode).join(', ')}`,
      '',
    )
  }

  requestBody.examples.forEach((example) => {
    lines.push(...renderExample(example), '')
  })

  return lines
}

/**
 * Build response list while retaining the sdk documentation conventions.
 * @param title - Human-readable label retained in generated documentation or metadata.
 * @param responses - Declared response variants used for status, media and model selection.
 * @returns The `string[]` result.
 */
const renderResponseList = (
  title: string,
  responses: readonly DocsResponseDetail[],
): string[] => {
  if (!responses.length) {
    return []
  }

  const lines = [`### ${title}`, '']
  responses.forEach((response) => {
    lines.push(`#### ${response.status}`, '')
    if (response.description) {
      lines.push(markdownEscape(response.description), '')
    }
    if (response.mediaTypes.length) {
      lines.push(
        `Media types: ${response.mediaTypes.map(markdownInlineCode).join(', ')}`,
        '',
      )
    }
    if (!response.examples.length && !response.mediaTypes.length) {
      lines.push('No response body documented.', '')
    }
    response.examples.forEach((example) => {
      lines.push(...renderExample(example), '')
    })
  })
  return lines
}

/**
 * Build response groups while retaining the sdk documentation conventions.
 * @param responses - Declared response variants used for status, media and model selection.
 * @returns The `string[]` result.
 */
export const renderResponseGroups = (
  responses: readonly DocsResponseDetail[],
): string[] => {
  if (!responses.length) {
    return []
  }

  /**
   * Undocumented for sdk documentation.
   */
  const undocumented = responses.filter(
    (response) =>
      response.status === 'default' &&
      response.description?.startsWith('No response contract was provided'),
  )

  /**
   * Groups for sdk documentation.
   */
  const groups = groupDocsResponses(
    responses.filter((response) => !undocumented.includes(response)),
  )
  return [
    '## Responses',
    '',
    ...renderResponseList('Undocumented responses', undocumented),
    ...renderResponseList('Success responses', groups.success),
    ...renderResponseList('Error responses', groups.errors),
    ...renderResponseList(
      'Empty responses',
      groups.empty.filter(
        (response) =>
          !groups.success.includes(response) &&
          !groups.errors.includes(response),
      ),
    ),
  ]
}
