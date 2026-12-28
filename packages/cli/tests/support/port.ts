/**
 * Port helpers for the `mcp serve` and `preview` specs, the only specs that
 * bind a real port. `freePort` asks the system for a free loopback port (so two
 * runs never collide and the fixed development ports stay untouched);
 * `portIsFree` is true when nothing accepts connections on it; `waitForHealth`
 * polls `GET /health` until the server answers; `blockPort` holds a port for
 * the rest of a scope so a spec can make it busy; `fetchText` asks a preview
 * server for one of its files; `statusForHost` asks under another host name.
 */
import * as Effect from 'effect/Effect'
import * as Schedule from 'effect/Schedule'
import { get } from 'node:http'
import { createServer } from 'node:net'

/**
 * Find a free loopback port.
 * @returns A lazy lookup; the probe server is closed before the port is returned.
 */
export const freePort = Effect.callback<number>((resume) => {
  const probe = createServer()
  probe.listen(0, '127.0.0.1', () => {
    const address = probe.address()
    const port = typeof address === 'object' && address ? address.port : 0
    probe.close(() => resume(Effect.succeed(port)))
  })
})

/**
 * Whether a connection to the port is refused.
 * @param port - Loopback port.
 * @param host - Host name or address to try (default `127.0.0.1`).
 * @returns `true` when nothing is listening.
 */
export const portIsFree = (port: number, host = '127.0.0.1') =>
  Effect.tryPromise(() => fetch(`http://${host}:${port}/health`)).pipe(
    Effect.map(() => false),
    Effect.orElseSucceed(() => true),
  )

/**
 * Wait until `/health` answers `ok`.
 * @param port - Loopback port.
 * @param host - Host name or address to ask (default `127.0.0.1`).
 * @returns A lazy wait; fails after about 60 seconds.
 */
export const waitForHealth = (port: number, host = '127.0.0.1') =>
  Effect.tryPromise(async () => {
    const response = await fetch(`http://${host}:${port}/health`)
    if (!response.ok) throw new Error(`health ${response.status}`)
    return response.text()
  }).pipe(Effect.retry({ schedule: Schedule.spaced('200 millis'), times: 300 }))

/**
 * Request a file, waiting for the server to start.
 * @param url - Full URL.
 * @returns Status, content type and body; fails after about 60 seconds without an answer.
 */
export const fetchText = (url: string) =>
  Effect.tryPromise(async () => {
    const response = await fetch(url)
    return {
      status: response.status,
      type: response.headers.get('content-type'),
      body: await response.text(),
    }
  }).pipe(Effect.retry({ schedule: Schedule.spaced('200 millis'), times: 300 }))

/**
 * Listen on a loopback port until the scope closes, so it is busy.
 * @param port - Port to hold.
 * @returns A lazy bind; needs a `Scope`.
 */
export const blockPort = (port: number) => {
  const blocker = createServer()
  return Effect.acquireRelease(
    Effect.callback<void>((resume) => {
      blocker.listen(port, '127.0.0.1', () => resume(Effect.void))
    }),
    () =>
      Effect.callback<void>((resume) => {
        blocker.close(() => resume(Effect.void))
      }),
  )
}

/**
 * Request the start page with a chosen `Host` header, which `fetch` does not allow.
 * @param port - Port of a running server.
 * @param host - `Host` header.
 * @returns The response status; fails when the server cannot be reached.
 */
export const statusForHost = (port: number, host: string) =>
  Effect.callback<number | undefined, Error>((resume) => {
    const request = get(
      { host: '127.0.0.1', port, headers: { host } },
      (response) => {
        response.resume()
        resume(Effect.succeed(response.statusCode))
      },
    )
    request.once('error', (error) => resume(Effect.fail(error)))
    return Effect.sync(() => request.destroy())
  })
