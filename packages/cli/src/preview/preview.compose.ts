/**
 * Composes the preview site for a manifest: one tab per generated target in
 * the hosted viewer's order (Docs, SDK, API Reference, Scalar, MCP,
 * Postman/OpenAPI) and the files that render them under `.specemit/preview/`.
 * `docs/` is copied into `content/` as is; the other pages are rendered from
 * the generated files, and static files (the Scalar bundle, downloads) are
 * copied into `public/`. A target the manifest does not list gets no tab and
 * no page. Nothing here writes to the output folder.
 */
import * as Effect from 'effect/Effect'
import type { ManifestDocument } from '../manifest/manifest.types'
import { copies, readGenerated } from './preview.inputs'
import { mcpFiles, postmanFiles } from './preview.compose.targets'
import {
  landingPage,
  previewConfig,
  scalarPage,
  sdkPage,
} from './preview.pages'
import { scalarPreviewViewer } from './preview.scalar'
import { viewSubtitle } from './preview.subtitles'
import type {
  ComposeInput,
  PreviewDeps,
  PreviewFile,
  PreviewTab,
} from './preview.types'

/**
 * The tabs a manifest gives, in the hosted viewer's order.
 * @param manifest - Decoded manifest.
 * @returns Tabs for the targets it lists.
 */
const tabsFor = (manifest: ManifestDocument): PreviewTab[] => {
  const t = manifest.targets
  return [
    ...(t.docs ? [{ label: 'Docs', path: '/' }] : []),
    ...(t.sdk ? [{ label: 'SDK', path: '/sdk' }] : []),
    ...(t.docs ? [{ label: 'API Reference', path: '/reference' }] : []),
    ...(t.scalar ? [{ label: 'Scalar', path: '/scalar' }] : []),
    ...(t.mcp ? [{ label: 'MCP', path: '/mcp' }] : []),
    ...(t.postman
      ? [{ label: 'Postman', path: '/postman' }]
      : t.openapi
        ? [{ label: 'OpenAPI', path: '/postman' }]
        : []),
  ]
}

/**
 * Files of the SDK view.
 * @param deps - Platform services.
 * @param input - Output folder and manifest.
 * @returns The SDK page.
 */
const sdkFiles = Effect.fn('PreviewSite.sdk')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
) {
  const record = input.manifest.targets.sdk
  if (!record) return []
  const files = yield* Effect.forEach(record.files, (file) =>
    Effect.map(readGenerated(deps, input, 'sdk', file.path), (content) => ({
      path: file.path,
      content,
    })),
  )
  const packageName =
    typeof record.options.packageName === 'string'
      ? record.options.packageName
      : 'sdk'
  const readme = files.find((file) => file.path === 'README.md')?.content
  const language =
    record.options.language === 'javascript' ? 'JavaScript' : 'TypeScript'
  const page = sdkPage({
    installPath: `${input.outDisplay}/sdk`,
    packageName,
    subtitle: viewSubtitle(
      `${language} SDK ${packageName}`,
      input.manifest.api.title,
    ),
    readme,
    files: files.filter((f) => f.path !== 'README.md'),
  })
  return [{ path: 'content/sdk/index.mdx', content: page }]
})

/**
 * Every file of the site for a manifest.
 * @param deps - Platform services, `SpecSource` and `McpTarget`.
 * @param input - Output folder, manifest and preview folder.
 * @returns The tabs and files, in a fixed order.
 */
export const composeFiles = Effect.fn('PreviewSite.composeFiles')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
) {
  const tabs = tabsFor(input.manifest)
  const home: PreviewFile[] = input.manifest.targets.docs
    ? copies(input, 'docs', 'content', new Set(['blume.config.ts']))
    : [
        {
          path: 'content/index.mdx',
          content: landingPage(input.manifest.api.title, tabs),
        },
      ]
  const scalar: PreviewFile[] = input.manifest.targets.scalar
    ? [
        {
          path: 'content/scalar/index.mdx',
          content: scalarPage(
            '/assets/scalar/preview.html',
            viewSubtitle(
              'Offline Scalar API reference',
              input.manifest.api.title,
            ),
          ),
        },
        ...copies(input, 'scalar', 'public/assets/scalar'),
        ...scalarPreviewViewer().map((file) => ({
          path: `public/assets/scalar/${file.path}`,
          content: file.content,
        })),
      ]
    : []
  const files: PreviewFile[] = [
    {
      path: 'blume.config.ts',
      content: previewConfig(input.manifest.api.title || 'API', tabs),
    },
    ...home,
    ...(yield* sdkFiles(deps, input)),
    ...scalar,
    ...(yield* mcpFiles(deps, input)),
    ...(yield* postmanFiles(deps, input)),
  ]
  return { tabs, files }
})
