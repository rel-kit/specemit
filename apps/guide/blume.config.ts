import { defineConfig } from 'blume'

/**
 * The Specemit developer guide: task guides only, no reference section.
 * Navigation comes from the folders and `meta.ts` files under `docs/`.
 */
export default defineConfig({
  title: 'Specemit guide',
  description:
    'Generate SDKs, docs, Scalar references, Postman collections and MCP servers from an OpenAPI specification with the specemit command.',
  content: { root: 'docs' },
  logo: { image: '/logo.svg', text: 'Specemit guide' },
  navigation: { sidebar: { display: 'flat' } },
  // The guide has no accounts or hosted features: no feedback widget and no
  // "Open in chat" links that send a page to an outside service.
  feedback: false,
  ai: { openInChat: false },
})
