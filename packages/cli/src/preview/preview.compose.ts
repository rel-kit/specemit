/**
 * Composes the preview site for a manifest: the viewer's files, the
 * `preview-data.json` it renders, the Scalar bundle, and the downloads. A
 * target the manifest does not list gets no view. The output folder is only
 * read, and nothing is written here.
 */
import * as Effect from 'effect/Effect'
import type { PreviewData } from '@specemit/preview-viewer'
import { UsageError } from '../errors'
import {
  downloadFolder,
  downloads,
  mcpData,
  postmanData,
} from './preview.compose.targets'
import { readDocs } from './preview.docs'
import { copies } from './preview.inputs'
import { requireInside } from './preview.paths'
import { scalarPreviewViewer } from './preview.scalar'
import type { ComposeInput, PreviewDeps, PreviewFile } from './preview.types'
import { viewerFiles } from './preview.viewer'

/** Where the viewer loads its data from, relative to the site root. */
export const previewDataFile = 'preview-data.json'

/**
 * Label of the last header tab: the Postman collection, or the OpenAPI files
 * when there is no collection.
 * @param data - Preview data.
 * @returns At most one label.
 */
const downloadLabels = (data: PreviewData): string[] => {
  if (data.postman) return ['Postman']
  return data.openapi ? ['OpenAPI'] : []
}

/**
 * Header tabs the viewer shows for some data, in its order.
 * @param data - Preview data.
 * @returns Tab labels.
 */
const viewLabels = (data: PreviewData): string[] => [
  ...(data.docs ? ['Docs', 'API Reference'] : []),
  ...(data.scalar ? ['Scalar'] : []),
  ...(data.mcp ? ['MCP'] : []),
  ...downloadLabels(data),
]

/**
 * Files copied from the output folder, and the page that shows Scalar.
 * @param input - Output folder and manifest.
 * @returns Copies and rendered files.
 */
const targetFiles = (input: ComposeInput): PreviewFile[] => [
  ...copies(input, 'scalar', 'scalar'),
  ...(input.manifest.targets.scalar
    ? scalarPreviewViewer().map(({ path, content }) => ({
        path: `scalar/${path}`,
        content,
      }))
    : []),
  ...(['mcp', 'postman', 'openapi'] as const).flatMap((target) =>
    copies(input, target, downloadFolder(target)),
  ),
]

/**
 * Refuse copied files that are links to somewhere else.
 * @param deps - Platform services.
 * @param input - Output folder and manifest.
 * @param copied - Files of the site.
 * @returns Nothing; `UsageError` naming the first file that leaves the folder it was generated in.
 */
const requireOwnFiles = Effect.fn('PreviewSite.requireOwnFiles')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
  copied: ReadonlyArray<PreviewFile>,
) {
  const fromMcp = new Set(
    copies(input, 'mcp', '').flatMap((file) =>
      'copyFrom' in file ? [file.copyFrom] : [],
    ),
  )
  const sources = copied.flatMap((file) =>
    'copyFrom' in file ? [file.copyFrom] : [],
  )
  const output = { directory: input.outDir, display: input.outDisplay }
  yield* requireInside(
    deps,
    output,
    sources.filter((file) => !fromMcp.has(file)),
  )
  yield* requireInside(
    deps,
    input.mcpPackage ?? output,
    sources.filter((file) => fromMcp.has(file)),
  )
})

/**
 * Collect what the viewer renders.
 * @param deps - Platform services, `SpecSource` and `McpTarget`.
 * @param input - Output folder and manifest.
 * @returns The data; a view is present only when its target was generated.
 */
const composeData = Effect.fn('PreviewSite.composeData')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
) {
  const { api, targets } = input.manifest
  const docs = targets.docs && (yield* readDocs(deps, input, targets.docs))
  const mcp = targets.mcp && (yield* mcpData(deps, input, targets.mcp))
  const postman = yield* postmanData(deps, input)
  const openapi = downloads(input.manifest, 'openapi')
  const operationCount = docs
    ? docs.pages.filter(({ kind }) => kind === 'operation').length
    : postman?.requests.length
  return {
    title: api.title || 'API',
    ...(operationCount === undefined ? {} : { operationCount }),
    ...(docs ? { docs } : {}),
    ...(targets.scalar ? { scalar: 'scalar/preview.html' } : {}),
    ...(mcp ? { mcp } : {}),
    ...(postman ? { postman } : {}),
    ...(openapi.length > 0 ? { openapi } : {}),
  } satisfies PreviewData
})

/**
 * Compose the site for a manifest.
 * @param deps - Platform services, `SpecSource` and `McpTarget`.
 * @param input - Output folder and manifest.
 * @returns The views and files; `UsageError` when no generated target has a view or a file links out of the output folder.
 */
export const composeSite = Effect.fn('PreviewSite.composeSite')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
) {
  const copied = targetFiles(input)
  yield* requireOwnFiles(deps, input, copied)
  const data = yield* composeData(deps, input)
  const views = viewLabels(data)
  if (views.length === 0)
    return yield* new UsageError({
      detail: `Nothing to preview: ${input.outDisplay} holds only ${Object.keys(input.manifest.targets).join(', ') || 'a manifest'}, which has no preview. Generate more with \`specemit generate <spec> -t docs -t scalar\`.`,
    })
  const files: PreviewFile[] = [
    { path: previewDataFile, content: JSON.stringify(data) },
    ...(yield* viewerFiles(deps)),
    ...copied,
  ]
  return {
    outDir: input.outDir,
    ...(input.mcpPackage ? { mcpDir: input.mcpPackage.directory } : {}),
    views,
    files,
  }
})
