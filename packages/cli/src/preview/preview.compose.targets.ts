/**
 * The MCP, Postman and OpenAPI parts of the preview data. Each reads its
 * generated files (the MCP `.env.example` and tools, the Postman collection)
 * and describes them for the viewer; `downloads` names the files the site
 * offers. A target the manifest does not list contributes nothing.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import type {
  DownloadFile,
  JsonValue,
  McpData,
  PostmanData,
} from '@specemit/preview-viewer'
import { environmentVariableNames } from '@specemit/sdk-generator-shared/artifact-views'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type {
  ManifestDocument,
  ManifestTargetRecord,
} from '../manifest/manifest.types'
import { mcpTools, postmanCollection, readGenerated } from './preview.inputs'
import { packageUsage, projectUsage } from './preview.mcp-commands'
import { targetFolder } from './preview.packages'
import type { ComposeInput, PreviewDeps } from './preview.types'

/**
 * Site folder a target's downloads are copied to.
 * @param target - Target name.
 * @returns Path relative to the site root.
 */
export const downloadFolder = (target: string): string => `downloads/${target}`

/**
 * A target's files as downloads.
 * @param manifest - Decoded manifest.
 * @param target - Target name.
 * @returns Names with their URLs relative to the site root.
 */
export const downloads = (
  manifest: ManifestDocument,
  target: 'mcp' | 'postman' | 'openapi',
): DownloadFile[] =>
  (manifest.targets[target]?.files ?? []).map(({ path }) => ({
    name: path,
    href: `${downloadFolder(target)}/${path.split('/').map(encodeURIComponent).join('/')}`,
  }))

/**
 * An object as plain JSON, the form `preview-data.json` stores it in.
 * @param value - Object from a generated file or the MCP definition.
 * @returns A copy without `undefined` values.
 */
const toJson = (value: JsonObject): { readonly [key: string]: JsonValue } =>
  // `JSON.stringify` writes only JSON values, so parsing its text cannot give anything else.
  JSON.parse(JSON.stringify(value))

/**
 * Describe the generated MCP server.
 * @param deps - Platform services, `SpecSource` and `McpTarget`.
 * @param input - Output folder and manifest.
 * @param record - The manifest's `mcp` record.
 * @returns The MCP view's data.
 */
export const mcpData = Effect.fn('PreviewSite.mcpData')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
  record: ManifestTargetRecord,
) {
  const { name: configured, transport: recorded } = record.options
  const env = record.files.some(({ path }) => path === '.env.example')
    ? yield* readGenerated(deps, input, 'mcp', '.env.example')
    : undefined
  const transport =
    recorded === 'streamable-http' || recorded === 'both' ? recorded : 'stdio'
  const name = typeof configured === 'string' ? configured : 'mcp'
  const projectPath = targetFolder(input, 'mcp').display
  const usage = input.mcpPackage
    ? packageUsage(name, transport, input.mcpPackage)
    : projectUsage(name, transport, projectPath)
  const view = Option.getOrUndefined(yield* mcpTools(deps, input, record))
  return {
    name,
    transport,
    projectPath,
    tools:
      view?.tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        method: tool.method.toUpperCase(),
        path: tool.path,
        inputSchema: toJson(tool.inputSchema),
      })) ?? null,
    components: toJson(view?.components ?? {}),
    environment: environmentVariableNames(env),
    ...usage,
    files: downloads(input.manifest, 'mcp'),
  } satisfies McpData
})

/**
 * Describe the generated Postman collection.
 * @param deps - Platform services.
 * @param input - Output folder and manifest.
 * @returns The Postman view's data, or nothing without a collection.
 */
export const postmanData = Effect.fn('PreviewSite.postmanData')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
) {
  const file = downloads(input.manifest, 'postman').find(({ name }) =>
    name.endsWith('.json'),
  )
  if (!file) return undefined
  const { name, requests } = yield* postmanCollection(deps, input, file.name)
  return {
    name: name ?? file.name,
    file,
    requests: requests.map((request) => ({
      id: request.identity,
      name: request.name,
      method: request.method.toUpperCase(),
      url: request.url,
      folder: request.folder,
      detail: toJson({
        request: request.request,
        responses: request.responses,
      }),
    })),
  } satisfies PostmanData
})
