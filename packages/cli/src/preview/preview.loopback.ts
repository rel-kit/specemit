/**
 * Makes the preview answer on `[::1]` as well as on `127.0.0.1`. The server binds
 * a single address, `127.0.0.1`, but `localhost` resolves to
 * `::1` first on many systems and some clients, such as Node's `fetch`, do not
 * fall back to IPv4. `forwardLoopback` listens on `[::1]:<port>` and pipes
 * every connection to `127.0.0.1:<port>`, so both names answer while nothing
 * listens beyond the loopback interface. The listener and its open
 * connections close with the caller's scope (an interrupt frees the port). On
 * a machine without IPv6 nothing is forwarded, which only a debug log says.
 * `node:net` runs on Node and Bun.
 */
import * as Effect from 'effect/Effect'
import { connect, createServer, type Server, type Socket } from 'node:net'
import { PreviewFailed } from '../errors'
import type { BindError } from './preview.types'

/**
 * Start the `[::1]` listener.
 * @param port - Preview port.
 * @param target - IPv4 loopback address the server listens on.
 * @param sockets - Receives every open connection, so the release can close them.
 * @returns The listener, or none without IPv6; `PreviewFailed` when `[::1]:<port>` is taken.
 */
const listen = (port: number, target: string, sockets: Set<Socket>) =>
  Effect.callback<Server | undefined, PreviewFailed>((resume) => {
    const server = createServer((client) => {
      const upstream = connect(port, target)
      for (const socket of [client, upstream]) {
        sockets.add(socket)
        socket.on('close', () => sockets.delete(socket))
        socket.on('error', () => {
          client.destroy()
          upstream.destroy()
        })
      }
      client.pipe(upstream).pipe(client)
    })
    server.once('error', (error: BindError) =>
      resume(
        error.code === 'EADDRINUSE'
          ? Effect.fail(
              new PreviewFailed({
                detail: `port ${port} is already in use on [::1] (localhost). Stop what is using it, or pass another port with --port <number>.`,
              }),
            )
          : Effect.logDebug('The preview does not answer on [::1]').pipe(
              Effect.annotateLogs({ code: error.code ?? 'unknown' }),
              Effect.as(undefined),
            ),
      ),
    )
    server.listen(port, '::1', () => resume(Effect.succeed(server)))
  })

/**
 * Close the listener and every connection it forwarded.
 * @param server - The listener, if one started.
 * @param sockets - Its open connections.
 * @returns A lazy close.
 */
const close = (server: Server | undefined, sockets: Set<Socket>) =>
  Effect.callback<void>((resume) => {
    for (const socket of sockets) socket.destroy()
    if (server === undefined) return resume(Effect.void)
    server.close(() => resume(Effect.void))
  })

/**
 * Forward `[::1]:<port>` to `<target>:<port>` for the rest of the scope.
 * @param port - Preview port.
 * @param target - IPv4 loopback address the server listens on.
 * @returns A scoped forwarder; `PreviewFailed` when `[::1]:<port>` is taken.
 */
export const forwardLoopback = Effect.fn('PreviewSite.forwardLoopback')(
  function* (port: number, target: string) {
    const sockets = new Set<Socket>()
    yield* Effect.acquireRelease(listen(port, target, sockets), (server) =>
      close(server, sockets),
    )
  },
)
