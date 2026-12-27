/**
 * Pure renderers for the MCP and Postman / OpenAPI preview pages. The MCP page
 * shows the tools table (name, method, path, description), the transport, the
 * environment variables the generated `.env.example` declares, client
 * configuration and download links; the Postman page shows the folder and
 * request summary, import steps and downloads. Rows come from the shared
 * `artifact-views` derivations the hosted viewer also uses.
 */
import { mcpClientInstructions } from '@specemit/sdk-generator-shared/artifact-views'
import {
  escapeCell,
  escapeMdx,
  fence,
  frontmatter,
  joinLines,
} from '@specemit/sdk-generator-core/generator/generate/docs/blume.mdx'
import type { McpPageInput, PostmanPageInput } from './preview.types'

/**
 * Render a GFM table.
 * @param columns - Header cells.
 * @param rows - Body rows; cells are escaped.
 * @returns Table lines.
 */
const table = (
  columns: ReadonlyArray<string>,
  rows: ReadonlyArray<ReadonlyArray<string>>,
): string[] => [
  `| ${columns.join(' | ')} |`,
  `| ${columns.map(() => '---').join(' | ')} |`,
  ...rows.map((row) => `| ${row.map(escapeCell).join(' | ')} |`),
  '',
]

/**
 * Client configuration for MCP hosts such as Claude Desktop or Cursor.
 * @param input - MCP page input.
 * @returns JSON text for the host's `mcpServers` setting.
 */
const clientConfig = (input: McpPageInput): string =>
  JSON.stringify(
    {
      mcpServers: {
        [input.name]:
          input.transport === 'stdio'
            ? {
                command: 'bun',
                args: ['run', `${input.projectPath}/src/index.ts`],
              }
            : { url: 'http://127.0.0.1:8787/mcp' },
      },
    },
    null,
    2,
  )

/**
 * Render the MCP tools section.
 * @param input - MCP page input.
 * @returns MDX lines.
 */
const toolsSection = (input: McpPageInput): string[] => [
  '## Tools',
  '',
  ...(input.tools
    ? table(
        ['Name', 'Method', 'Path', 'Description'],
        input.tools.tools.map((t) => [
          `\`${t.name}\``,
          `\`${t.method}\``,
          `\`${t.path}\``,
          t.description,
        ]),
      )
    : [
        'The tools table needs the normalized specification; generate the `openapi` or `scalar` target alongside `mcp` to list them here.',
        '',
      ]),
]

/**
 * Render the MCP page.
 * @param input - Tools, transport, environment, paths and downloads.
 * @returns MDX content.
 */
export const mcpPage = (input: McpPageInput): string => {
  const commands = mcpClientInstructions(input.transport)
  return joinLines([
    ...frontmatter([
      ['title', 'MCP'],
      ['description', input.subtitle],
    ]),
    ...toolsSection(input),
    '## Transports',
    '',
    `This server was generated for \`${input.transport}\`.`,
    '',
    '## Environment variables',
    '',
    ...(input.environment.length > 0
      ? input.environment.map((name) => `- \`${name}\``)
      : ['None.']),
    '',
    '## Client configuration',
    '',
    escapeMdx(commands.connection),
    '',
    ...fence(
      'bash',
      'Build',
      `cd ${input.projectPath}\n${commands.buildCommand}`,
    ),
    '',
    ...(commands.startCommand
      ? [...fence('bash', 'Start', commands.startCommand), '']
      : []),
    ...fence('bash', 'Inspect', commands.inspectorCommand),
    '',
    ...fence('json', 'MCP client settings', clientConfig(input)),
    '',
    '## Download',
    '',
    ...input.downloads.map(
      (file) => `- [${escapeMdx(file)}](/downloads/mcp/${file})`,
    ),
  ])
}

/**
 * Render the collection summary: folders, requests and import steps.
 * @param input - Collection summary.
 * @param name - Collection name or file name.
 * @returns MDX lines.
 */
const collectionSection = (input: PostmanPageInput, name: string): string[] => {
  const folders = [...new Set(input.requests.map((r) => r.folder))]
  const count = (folder: string) =>
    input.requests.filter((r) => r.folder === folder).length
  return [
    `**${escapeMdx(name)}**: ${input.requests.length} requests in ${folders.length} folders.`,
    '',
    '## Folders',
    '',
    ...table(
      ['Folder', 'Requests'],
      folders.map((folder) => [folder || '(root)', String(count(folder))]),
    ),
    '## Requests',
    '',
    ...table(
      ['Method', 'Name', 'URL', 'Folder'],
      input.requests.map((r) => [
        `\`${r.method}\``,
        r.name,
        `\`${r.url}\``,
        r.folder,
      ]),
    ),
    '## Import into Postman',
    '',
    '1. Download the collection below.',
    '2. In Postman, choose **Import** and drop the file in.',
    '3. Set the `baseUrl` collection variable to your API server.',
    '',
  ]
}

/**
 * Render the Postman / OpenAPI page.
 * @param input - Collection summary and downloadable files.
 * @returns MDX content.
 */
export const postmanPage = (input: PostmanPageInput): string =>
  joinLines([
    ...frontmatter([
      ['title', input.collectionFile ? 'Postman' : 'OpenAPI'],
      ['description', input.subtitle],
    ]),
    ...(input.collectionFile
      ? collectionSection(input, input.collectionName ?? input.collectionFile)
      : []),
    '## Downloads',
    '',
    ...(input.collectionFile
      ? [
          `- [${escapeMdx(input.collectionFile)}](/downloads/postman/${input.collectionFile})`,
        ]
      : []),
    ...input.openapiFiles.map(
      (file) => `- [${escapeMdx(file)}](/downloads/openapi/${file})`,
    ),
  ])
