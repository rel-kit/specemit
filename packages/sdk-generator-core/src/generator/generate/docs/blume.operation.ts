/**
 * Blume MDX for an operation's sections: parameters as `ParamField` (cookie
 * parameters as a table), the request body with its examples in a
 * `RequestExample`, and the responses with theirs in a `ResponseExample`, one
 * fence per media type. Every value from the specification is MDX-escaped.
 * `blume.render.ts` dispatches the model's structures here.
 */
import type { DocsMediaExample } from '@specemit/sdk-generator-shared/generator/generate/docs/examples'
import { escapeMdx, fence, jsxString } from './blume.mdx'
import { renderTable } from './blume.render.table'
import type {
  DocsParameterDetail,
  DocsRequestBodyDetail,
  DocsResponseDetail,
} from './content'

/** `ParamField` locations; other locations fall back to a table. */
const paramFieldLocations = new Set(['path', 'query', 'header'])

/**
 * Serialize an example value for a code fence.
 * @param value - Example from the specification or a generated sample.
 * @returns The language and the code text.
 */
const exampleCode = (value: DocsMediaExample['value']): [string, string] =>
  typeof value === 'string'
    ? ['text', value]
    : ['json', JSON.stringify(value, null, 2)]

/**
 * Render one parameter as a `ParamField`, or a table row for other locations.
 * @param parameter - Parameter detail from the model.
 * @returns MDX lines.
 */
const renderParameter = (parameter: DocsParameterDetail): string[] => {
  const example = parameter.examples?.[0]
  const body = [
    ...(parameter.description ? [escapeMdx(parameter.description)] : []),
    ...(example ? [`Example: \`${JSON.stringify(example.value)}\``] : []),
  ]
  const required = parameter.required ? ' required' : ''
  return [
    `<ParamField ${parameter.in}=${jsxString(parameter.name)}${required}>`,
    ...(body.length > 0
      ? body.flatMap((line, index) =>
          index === 0 ? [`  ${line}`] : ['', `  ${line}`],
        )
      : ['  No description.']),
    '</ParamField>',
    '',
  ]
}

/**
 * Render the parameters section.
 * @param parameters - Every non-body parameter of the operation.
 * @returns MDX lines; nothing when there are no parameters.
 */
export const renderParameters = (
  parameters: readonly DocsParameterDetail[],
): string[] => {
  if (parameters.length === 0) return []
  const fields = parameters.filter((p) => paramFieldLocations.has(p.in))
  const others = parameters.filter((p) => !paramFieldLocations.has(p.in))
  return [
    '## Parameters',
    '',
    ...fields.flatMap(renderParameter),
    ...(others.length === 0
      ? []
      : renderTable({
          columns: ['Name', 'In', 'Required', 'Description'],
          rows: others.map((p) => [
            `\`${p.name}\``,
            p.in,
            p.required ? 'yes' : 'no',
            p.description ?? '',
          ]),
        })),
  ]
}

/**
 * Render example fences for one container component.
 * @param component - `RequestExample` or `ResponseExample`.
 * @param examples - Titles and example values.
 * @returns MDX lines; nothing when there are no examples.
 */
export const renderExamples = (
  component: 'RequestExample' | 'ResponseExample',
  examples: ReadonlyArray<readonly [string, DocsMediaExample['value']]>,
): string[] => {
  if (examples.length === 0) return []
  const fences = examples.flatMap(([title, value]) => {
    const [language, code] = exampleCode(value)
    return [...fence(language, title, code), '']
  })
  return [`<${component}>`, '', ...fences, `</${component}>`, '']
}

/**
 * Render the request body section and its examples.
 * @param body - Request body detail.
 * @returns MDX lines.
 */
export const renderRequestBody = (body: DocsRequestBodyDetail): string[] => {
  if (body.mediaTypes.length === 0 && !body.description) return []
  return [
    '## Request body',
    '',
    ...(body.description ? [escapeMdx(body.description), ''] : []),
    body.required
      ? 'The request body is required.'
      : 'The request body is optional.',
    '',
    ...(body.mediaTypes.length > 0
      ? [
          `Media types: ${body.mediaTypes.map((type) => `\`${type}\``).join(', ')}`,
          '',
        ]
      : []),
    ...renderExamples(
      'RequestExample',
      body.examples.map(
        (example) => [example.mediaType, example.value] as const,
      ),
    ),
  ]
}

/**
 * Render the responses section and their examples.
 * @param responses - Response details in specification order.
 * @returns MDX lines.
 */
export const renderResponses = (
  responses: readonly DocsResponseDetail[],
): string[] => {
  if (responses.length === 0) return []
  const examples = responses.flatMap((response) =>
    response.examples.map(
      (example) =>
        [`${response.status} ${example.mediaType}`, example.value] as const,
    ),
  )
  return [
    '## Responses',
    '',
    ...responses.flatMap((response) => [
      `### ${escapeMdx(response.status)}`,
      '',
      response.description
        ? escapeMdx(response.description)
        : 'No description.',
      '',
      ...(response.mediaTypes.length === 0
        ? ['No response body documented.', '']
        : [
            `Media types: ${response.mediaTypes.map((type) => `\`${type}\``).join(', ')}`,
            '',
          ]),
    ]),
    ...renderExamples('ResponseExample', examples),
  ]
}
