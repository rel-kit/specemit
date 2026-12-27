/**
 * The MCP and Postman / OpenAPI parts of the preview composition: each reads
 * its generated files (MCP `.env.example` and tools, the Postman collection),
 * renders its page, and lists the files copied into `public/downloads/`. A
 * target the manifest does not list contributes nothing.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { environmentVariableNames } from '@specemit/sdk-generator-shared/artifact-views'
import {
  copies,
  mcpTools,
  postmanCollection,
  readGenerated,
} from './preview.inputs'
import { mcpPage, postmanPage } from './preview.pages.targets'
import { viewSubtitle } from './preview.subtitles'
import type { ComposeInput, PreviewDeps } from './preview.types'

/**
 * Files of the MCP view: its page and the project files as downloads.
 * @param deps - Platform services.
 * @param input - Output folder and manifest.
 * @returns Page and copies.
 */
export const mcpFiles = Effect.fn('PreviewSite.mcp')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
) {
  const record = input.manifest.targets.mcp
  if (!record) return []
  const env = record.files.some((f) => f.path === '.env.example')
    ? yield* readGenerated(deps, input, 'mcp', '.env.example')
    : undefined
  const transport =
    record.options.transport === 'streamable-http' ||
    record.options.transport === 'both'
      ? record.options.transport
      : 'stdio'
  const name =
    typeof record.options.name === 'string' ? record.options.name : 'mcp'
  const page = mcpPage({
    name,
    subtitle: viewSubtitle(`MCP server ${name}`, input.manifest.api.title),
    transport,
    tools: Option.getOrUndefined(yield* mcpTools(deps, input, record)),
    environment: environmentVariableNames(env),
    projectPath: `${input.outDisplay}/mcp`,
    downloads: record.files.map((file) => file.path),
  })
  return [
    { path: 'content/mcp/index.mdx', content: page },
    ...copies(input, 'mcp', 'public/downloads/mcp'),
  ]
})

/**
 * Files of the Postman / OpenAPI view.
 * @param deps - Platform services.
 * @param input - Output folder and manifest.
 * @returns Page and download copies.
 */
export const postmanFiles = Effect.fn('PreviewSite.postman')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
) {
  const { postman, openapi } = input.manifest.targets
  if (!postman && !openapi) return []
  const collectionFile = postman?.files.find((file) =>
    file.path.endsWith('.json'),
  )?.path
  const collection = collectionFile
    ? yield* postmanCollection(deps, input, collectionFile)
    : undefined
  const page = postmanPage({
    collectionFile,
    collectionName: collection?.name,
    subtitle: viewSubtitle(
      collectionFile
        ? 'Postman collection and OpenAPI document'
        : 'OpenAPI document',
      input.manifest.api.title,
    ),
    requests: collection?.requests ?? [],
    openapiFiles: (openapi?.files ?? []).map((file) => file.path),
  })
  return [
    { path: 'content/postman/index.mdx', content: page },
    ...copies(input, 'postman', 'public/downloads/postman'),
    ...copies(input, 'openapi', 'public/downloads/openapi'),
  ]
})
