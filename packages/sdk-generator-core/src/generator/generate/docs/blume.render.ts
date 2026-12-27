/**
 * Renders the documentation model's generated structures as Blume MDX. Each
 * structure type maps to a Blume built-in where one fits (`ParamField`,
 * `RequestExample`, `ResponseExample`, a `:::info` callout, titled code
 * fences) and to plain Markdown tables and fences otherwise; the mapping is
 * recorded in the change's `design.md` ("Phase 4 notes"). Operation sections
 * live in `blume.operation.ts`. The output never imports anything, and every
 * value taken from the specification is escaped for MDX.
 */
import { escapeMdx, fence } from './blume.mdx'
import {
  renderExamples,
  renderParameters,
  renderRequestBody,
  renderResponses,
} from './blume.operation'
import { renderTable } from './blume.render.table'
import type {
  GeneratedDocumentationStructure,
  GeneratedEndpointStructure,
  GeneratedSdkSnippetStructure,
} from './model'

/** Section titles for the model's table and schema slots. */
const slotTitles: Readonly<Record<string, string>> = {
  readiness: 'API readiness',
  servers: 'Servers',
  operations: 'Operations',
  schemas: 'Schemas',
}

/**
 * Render the endpoint summary table.
 * @param structure - Endpoint structure.
 * @returns MDX lines.
 */
const renderEndpoint = ({ endpoint }: GeneratedEndpointStructure): string[] =>
  renderTable({
    columns: ['Method', 'Path', 'SDK method', 'Resource group'],
    rows: [
      [
        `\`${endpoint.method}\``,
        `\`${endpoint.path}\``,
        `\`${endpoint.sdkMethod}\``,
        endpoint.tag,
      ],
    ],
  })

/**
 * Render authentication requirements as an info callout.
 * @param requirements - Requirement lines from the model.
 * @returns MDX lines; nothing when the operation needs no authentication.
 */
const renderSecurity = (requirements: readonly string[]): string[] =>
  requirements.length === 0
    ? []
    : [
        ':::info[Authentication]',
        ...requirements.map((r) => `- ${escapeMdx(r)}`),
        ':::',
        '',
      ]

/**
 * Render an SDK snippet as a titled TypeScript fence.
 * @param structure - Snippet structure.
 * @param slot - Node slot; `configuration` slots are titled "SDK configuration".
 * @returns MDX lines.
 */
const renderSnippet = (
  structure: GeneratedSdkSnippetStructure,
  slot: string,
): string[] => {
  const title =
    slot === 'configuration' || slot === 'sdk-configuration'
      ? 'SDK configuration'
      : 'SDK usage'
  return [
    `## ${title}`,
    '',
    ...fence(
      'ts',
      `title=${JSON.stringify(title)}`,
      structure.lines.join('\n'),
    ),
    '',
  ]
}

/**
 * Render one generated structure as Blume MDX.
 * @param structure - Structure from a documentation node.
 * @param slot - The node's slot (for example `readiness` or `configuration`), used for section titles.
 * @returns MDX lines.
 */
export const renderBlumeStructure = (
  structure: GeneratedDocumentationStructure,
  slot: string,
): string[] => {
  switch (structure.type) {
    case 'endpoint':
      return renderEndpoint(structure)
    case 'parameter-table':
      return renderParameters(structure.parameters)
    case 'request-body':
      return renderRequestBody(structure.requestBody)
    case 'response-table':
      return renderResponses(structure.responses)
    case 'security':
      return renderSecurity(structure.requirements)
    case 'sdk-snippet':
      return renderSnippet(structure, slot)
    case 'schema':
      return renderSchema(structure.name, structure.schema)
    case 'examples':
      return renderExamples(
        'ResponseExample',
        structure.examples.map(
          (example) => [example.summary ?? 'Example', example.value] as const,
        ),
      )
    case 'table':
      return [
        `## ${slotTitles[slot] ?? escapeMdx(slot)}`,
        '',
        ...renderTable(structure.table),
      ]
  }
}

/**
 * Render a schema slot: a list of names or a JSON block.
 * @param name - Slot name.
 * @param schema - Schema value from the model.
 * @returns MDX lines; nothing for an empty list.
 */
const renderSchema = (
  name: string,
  schema: Extract<
    GeneratedDocumentationStructure,
    { type: 'schema' }
  >['schema'],
): string[] => {
  const title = `## ${slotTitles[name] ?? escapeMdx(name)}`
  if (Array.isArray(schema))
    return schema.length === 0
      ? []
      : [title, '', ...schema.map((item) => `- ${escapeMdx(String(item))}`), '']
  return [
    title,
    '',
    ...fence('json', undefined, JSON.stringify(schema, null, 2)),
    '',
  ]
}
