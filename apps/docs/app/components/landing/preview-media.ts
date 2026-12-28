/**
 * The screenshots the landing page uses. `previewShots` are the five
 * `specemit preview` views and one operation page of the Swagger Petstore example at stable paths
 * under `public/cli-preview/` (`<id>.png`, 1440×1000). `bun run
 * capture:cli-previews` regenerates every file from the fixture.
 */
import type { PreviewShot } from './preview-media.types'
export type * from './preview-media.types'

/** Size every screenshot is captured at. */
const shotSize = { width: 1440, height: 1000 } as const

/** One screenshot per preview view, in navigation order, and an operation page. */
export const previewShots: ReadonlyArray<PreviewShot> = [
  {
    id: 'docs',
    label: 'Docs',
    route: '/',
    src: '/cli-preview/docs.png',
    ...shotSize,
    alt: 'Docs view of the generated Swagger Petstore documentation: a sidebar of pages and resources, and the API overview with its operations, resource groups and servers.',
  },
  {
    id: 'operation',
    label: 'Operation page',
    route: '/?page=pet/get-pet-by-id',
    src: '/cli-preview/operation.png',
    ...shotSize,
    alt: 'Docs page of one operation, Find pet by ID: its endpoint and SDK call, beside a sidebar listing every pet operation and an outline of the page.',
  },
  {
    id: 'api-reference',
    label: 'API Reference',
    route: '/?view=reference',
    src: '/cli-preview/api-reference.png',
    ...shotSize,
    alt: 'API Reference view: a card per resource and a table of every operation with its method, path, name and responses.',
  },
  {
    id: 'scalar',
    label: 'Scalar',
    route: '/?view=scalar',
    src: '/cli-preview/scalar.png',
    ...shotSize,
    alt: 'Scalar view: the interactive Scalar reference with operations grouped by tag, the server URL, authentication and client library examples.',
  },
  {
    id: 'mcp',
    label: 'MCP',
    route: '/?view=mcp',
    src: '/cli-preview/mcp.png',
    ...shotSize,
    alt: 'MCP view: numbered steps to install and build the generated MCP server and connect an MCP client to it.',
  },
  {
    id: 'postman',
    label: 'Postman',
    route: '/?view=postman',
    src: '/cli-preview/postman.png',
    ...shotSize,
    alt: 'Postman view: a download card for the generated collection of 19 requests in 3 folders, import steps and the list of requests.',
  },
]
