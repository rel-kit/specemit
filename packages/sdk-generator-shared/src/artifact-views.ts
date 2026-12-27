/**
 * Pure derivations behind the generated-output views, shared by the hosted
 * viewer (`apps/docs/app/artifacts/artifact-workflow.ts`) and the CLI preview,
 * so both show the same MCP tools table, Postman request summary, MCP
 * environment variables and client instructions. Inputs are untrusted JSON
 * from generated files; every field is narrowed before use and nothing throws.
 */
import * as Predicate from 'effect/Predicate'
import type { McpRuntimeDefinition } from './generator/artifact-workflows/mcp-runtime.types'
import type { JsonObject } from './generator/artifact-workflows/types'
import type {
  McpClientInstructions,
  McpToolsView,
  McpTransportName,
  PostmanRequestView,
} from './artifact-views.types'
import { objectValue, postmanRequestUrl } from './artifact-views.url'
export type * from './artifact-views.types'
export { objectValue } from './artifact-views.url'

/**
 * The MCP tools table of a runtime definition.
 * @param definition - Runtime definition from the MCP generator, if any.
 * @returns Tools with their operation method and path, and the shared components.
 */
export const mcpToolViews = (
  definition: McpRuntimeDefinition | undefined,
): McpToolsView => {
  if (!definition) return { components: {}, tools: [] }
  return {
    components: objectValue(definition.components),
    tools: definition.tools.map((tool) => ({
      annotations: Object.fromEntries(
        Object.entries(tool.annotations).filter(
          (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
        ),
      ),
      description: tool.description,
      inputSchema: tool.inputSchema,
      method: tool.operation.method,
      name: tool.name,
      outputSchema: tool.outputSchema,
      path: tool.operation.path,
    })),
  }
}

/**
 * Collect the requests of one item list, descending into folders.
 * @param items - A collection's or folder's `item` value.
 * @param folders - Folder names above these items.
 * @param parentIdentity - Identity of the enclosing folder.
 * @param requests - Receives the requests in collection order.
 */
const visitItems = (
  items: JsonObject[string],
  folders: ReadonlyArray<string>,
  parentIdentity: string,
  requests: Array<PostmanRequestView>,
): void => {
  if (!Array.isArray(items)) return
  items.forEach((itemValue, index) => {
    const item = objectValue(itemValue)
    const identity = parentIdentity ? `${parentIdentity}.${index}` : `${index}`
    if (Array.isArray(item.item)) {
      visitItems(
        item.item,
        [...folders, Predicate.isString(item.name) ? item.name : 'Folder'],
        identity,
        requests,
      )
      return
    }
    const request = objectValue(item.request)
    if (!Predicate.isString(request.method)) return
    requests.push({
      folder: folders.join(' / '),
      identity,
      method: request.method,
      name: Predicate.isString(item.name) ? item.name : request.method,
      url: postmanRequestUrl(request.url),
      request,
      responses: Array.isArray(item.response) ? item.response : [],
    })
  })
}

/**
 * Flatten a Postman collection into its requests.
 * @param collection - Parsed collection, if any.
 * @returns Requests in collection order with their folder path.
 */
export const postmanRequestViews = (
  collection: JsonObject | undefined,
): PostmanRequestView[] => {
  const requests: Array<PostmanRequestView> = []
  visitItems(collection?.item, [], '', requests)
  return requests
}

/**
 * The variable names a generated `.env.example` declares.
 * @param envExample - File contents, if the file exists.
 * @returns Upper-case names in file order.
 */
export const environmentVariableNames = (
  envExample: string | undefined,
): string[] =>
  envExample
    ?.split('\n')
    .flatMap((line) =>
      /^[A-Z][A-Z0-9_]*=/.test(line) ? [line.slice(0, line.indexOf('='))] : [],
    ) ?? []

/**
 * How to build, start and inspect a generated MCP server.
 * @param transport - The transport the project was generated for.
 * @returns Commands and connection text for that transport.
 */
export const mcpClientInstructions = (
  transport: McpTransportName,
): McpClientInstructions => ({
  buildCommand: 'bun install\nbun run build',
  inspectorCommand:
    transport === 'stdio'
      ? 'bunx @modelcontextprotocol/inspector bun run src/index.ts'
      : 'bunx @modelcontextprotocol/inspector --server-url http://127.0.0.1:8787/mcp --transport http',
  startCommand: transport === 'stdio' ? undefined : 'bun run start',
  healthUrl: transport === 'stdio' ? undefined : 'http://127.0.0.1:8787/health',
  connection:
    transport === 'stdio'
      ? 'Inspector starts this generated server over STDIO. Add the API environment variables shown below in Inspector, then open Tools, list the tools, choose one, and run it.'
      : 'Inspector connects directly to this generated server at http://127.0.0.1:8787/mcp. Set the API environment variables shown below before starting the server, then open Tools, list the tools, and run one.',
})
