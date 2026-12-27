/**
 * Files used by template registration.
 */
const files: Record<
  string,
  {
    /**
     * File retained by the template registration contract.
     */
    file: string

    /**
     * Type retained by the template registration contract.
     */
    type: string
  }
> = {
  '/': { file: 'index.html', type: 'text/html' },
  '/scalar.js': { file: 'scalar.js', type: 'text/javascript' },
  '/viewer.js': { file: 'viewer.js', type: 'text/javascript' },
  '/openapi.json': { file: 'openapi.json', type: 'application/json' },
}

/**
 * Server used by template registration.
 */
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(process.env.PORT ?? 3000),
  /**
   * Fetch for template registration.
   * @param request - Request options or validated product request consumed by this boundary.
   * @returns The `Response` result.
   */
  fetch(request) {
    if (!['GET', 'HEAD'].includes(request.method))
      return new Response(null, { status: 405 })
    const url = new URL(request.url)
    if (!['127.0.0.1', 'localhost'].includes(url.hostname))
      return new Response(null, { status: 403 })
    if (url.pathname === '/health') return Response.json({ status: 'ok' })
    const entry = files[url.pathname]
    if (!entry) return new Response(null, { status: 404 })
    return new Response(
      request.method === 'HEAD'
        ? null
        : Bun.file(new URL(entry.file, import.meta.url)),
      {
        headers: {
          'content-type': entry.type,
          'content-security-policy':
            "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self' https: http://127.0.0.1:* http://localhost:*; frame-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
          'x-content-type-options': 'nosniff',
          'referrer-policy': 'no-referrer',
        },
      },
    )
  },
})

/**
 * Shutdown for template registration.
 * @returns An unknown JSON value validated or formatted at the public protocol boundary.
 */
const shutdown = () => server.stop(true)
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
console.log(`API reference: ${server.url}`)
