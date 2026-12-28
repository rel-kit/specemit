/**
 * Port check for the preview server. `requireFreePort` fails when something
 * already answers on `127.0.0.1:<port>`. Binding alone does not catch this: on
 * macOS a second server can bind the loopback address while another listens on
 * every interface, and the printed address would then depend on who answers.
 * `node:net` runs on Node and Bun.
 */
import * as Effect from 'effect/Effect'
import { connect } from 'node:net'
import { PreviewFailed } from '../errors'

/**
 * Try one TCP connection and close it again.
 * @param port - Port to try.
 * @param host - Loopback address.
 * @returns Whether something accepted the connection.
 */
const accepts = (port: number, host: string) =>
  Effect.callback<boolean>((resume) => {
    const socket = connect(port, host)
    const settle = (answer: boolean) => {
      socket.destroy()
      resume(Effect.succeed(answer))
    }
    socket.once('connect', () => settle(true))
    socket.once('error', () => settle(false))
    return Effect.sync(() => socket.destroy())
  })

/**
 * Fail when the preview port is taken.
 * @param port - Preview port; `0` asks the system for a free one and always passes.
 * @param host - Loopback address the server will bind.
 * @returns Nothing; `PreviewFailed` naming `--port` when something answers there.
 */
export const requireFreePort = Effect.fn('PreviewSite.requireFreePort')(
  function* (port: number, host: string) {
    if (port !== 0 && (yield* accepts(port, host)))
      return yield* new PreviewFailed({
        detail: `port ${port} is already in use, maybe by another preview. Stop what is using it, or pass another port with --port <number>.`,
      })
  },
)
