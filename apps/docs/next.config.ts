import type { NextConfig } from 'next'

/**
 * The CLI landing page, built as a static export (`out/`) for Cloudflare
 * Pages: no server runtime, so no rewrites, image optimizer or server-only
 * packages.
 */
const nextConfig: NextConfig = {
  /** Write plain HTML, CSS, JavaScript and media to `out/`. */
  output: 'export',
  /** Serve images as committed; the export has no image optimizer. */
  images: { unoptimized: true },
  /** Source extensions supported by the documentation application. */
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
  /** Preserve strict React lifecycle checks. */
  reactStrictMode: true,
  /** Compile the first-party UI source workspace through Next. */
  transpilePackages: ['@specemit/ui'],
}

export default nextConfig
