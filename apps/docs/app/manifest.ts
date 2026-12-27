import type { MetadataRoute } from 'next'

/** Rendered once at build time into the static export. */
export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: '#ffffff',
    description:
      'A command-line tool that turns an OpenAPI spec into a TypeScript SDK, docs, a Scalar reference, a Postman collection and an MCP server.',
    display: 'standalone',
    icons: [
      {
        sizes: '180x180',
        src: '/apple-icon.png',
        type: 'image/png',
      },
      {
        sizes: '512x512',
        src: '/icon.png',
        type: 'image/png',
      },
    ],
    name: 'Specemit',
    short_name: 'Specemit',
    start_url: '/',
    theme_color: '#ffffff',
  }
}
