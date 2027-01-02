/** Starts local HTTP servers that stop with their scope. */
import * as Effect from 'effect/Effect'
import { OutputFailed } from '../verify-cli-package/verify.errors'

/**
 * Serve requests on a free local port.
 * @param answer - Answers one request.
 * @returns The port and its URL; `OutputFailed` when nothing can listen. The server stops with the scope.
 */
export const serveLocally = (answer: (request: Request) => Response) =>
  Effect.acquireRelease(
    Effect.try({
      try: () => Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: answer }),
      catch: (cause) =>
        new OutputFailed({
          path: '127.0.0.1',
          detail: `no local server: ${cause}`,
        }),
    }),
    (server) => Effect.promise(() => server.stop(true)),
  ).pipe(Effect.map(({ port }) => ({ port, url: `http://127.0.0.1:${port}` })))
