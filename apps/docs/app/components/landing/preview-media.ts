/**
 * The media the landing page's output-preview section shows. `previewShots`
 * are the six `specemit preview` views of the Swagger Petstore example, each
 * in a light and a dark capture at stable paths under `public/cli-preview/`
 * (`<id>-light.png`, `<id>-dark.png`, 1440×1000). `bun run capture:cli-previews`
 * regenerates every file from the fixture; the section shows the one that
 * matches the page theme. `previewVideo` is the walkthrough, a silent MP4
 * rendered from `scripts/cli-walkthrough/` (`bun run render:cli-walkthrough`).
 */
import type { PreviewShot, PreviewVideo } from './preview-media.types'
export type * from './preview-media.types'

/** Size every screenshot is captured at. */
const shotSize = { width: 1440, height: 1000 } as const

/**
 * The light and dark captures of one view.
 * @param id - The view id, which is also the file name stem.
 * @returns Public paths of `<id>-light.png` and `<id>-dark.png`.
 */
const captures = (id: PreviewShot['id']): PreviewShot['src'] => ({
  light: `/cli-preview/${id}-light.png`,
  dark: `/cli-preview/${id}-dark.png`,
})

/** One screenshot pair per preview view, in the preview site's navigation order. */
export const previewShots: ReadonlyArray<PreviewShot> = [
  {
    id: 'docs',
    label: 'Docs',
    route: '/',
    src: captures('docs'),
    ...shotSize,
    alt: 'Docs view of the generated Swagger Petstore documentation: the API overview with an API readiness table of operations, resource groups, models, servers and authentication.',
  },
  {
    id: 'sdk',
    label: 'SDK',
    route: '/sdk',
    src: captures('sdk'),
    ...shotSize,
    alt: 'SDK view: install command for the generated TypeScript SDK and a usage example that creates an SdkClient with a base URL and authentication headers.',
  },
  {
    id: 'api-reference',
    label: 'API Reference',
    route: '/reference/pet/find-pets-by-status',
    src: captures('api-reference'),
    ...shotSize,
    alt: 'API Reference view of the “Finds Pets by status” operation: method, path and SDK method, its query parameter, responses, and an example JSON response.',
  },
  {
    id: 'scalar',
    label: 'Scalar',
    route: '/scalar',
    src: captures('scalar'),
    ...shotSize,
    alt: 'Scalar view: the interactive Scalar reference with operations grouped by tag, the server URL, authentication and client library examples.',
  },
  {
    id: 'mcp',
    label: 'MCP',
    route: '/mcp',
    src: captures('mcp'),
    ...shotSize,
    alt: 'MCP view: the generated MCP server’s tools table listing each tool’s name, HTTP method, path and description.',
  },
  {
    id: 'postman',
    label: 'Postman',
    route: '/postman',
    src: captures('postman'),
    ...shotSize,
    alt: 'Postman view: the generated collection’s 19 requests in 3 folders, with each request’s method, name, URL and folder.',
  },
]

/**
 * The walkthrough: a silent 39-second video rendered from
 * `scripts/cli-walkthrough/` out of the real session transcript, a real
 * `specemit preview` start and the captures above. The poster is a frame of it
 * at the same size, so the frame reserves its space before anything loads.
 */
export const previewVideo: PreviewVideo | undefined = {
  src: '/cli-preview/walkthrough.mp4',
  poster: '/cli-preview/walkthrough-poster.png',
  width: 1600,
  height: 1000,
  title: 'Specemit walkthrough: generate, then preview',
  description:
    'Running specemit on the Swagger Petstore specification: it asks where the specification is, what to generate and where to write it, writes the files, then specemit preview serves the Docs, SDK, API Reference, Scalar, MCP and Postman views in light and dark.',
}
