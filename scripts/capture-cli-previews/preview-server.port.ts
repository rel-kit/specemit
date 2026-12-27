/**
 * Picks a free TCP port for the preview server. Candidates come from the
 * uncommon range 47000–48999, away from the dev servers this repository uses
 * (3001, 4400, 4500, 4501). A candidate is probed by binding it on the
 * unspecified address (which conflicts with both IPv4 and IPv6 listeners) and
 * closing it again; the preview then binds it a moment later.
 */
import { createServer } from 'node:net'
import * as Effect from 'effect/Effect'

const rangeStart = 47_000
const rangeSize = 2_000
const attempts = 25

/**
 * Whether a port can be bound right now.
 * @param port - Candidate port.
 * @returns `true` when binding and closing succeeded; never fails.
 */
export const isPortFree = (port: number): Effect.Effect<boolean> =>
  Effect.callback<boolean>((resume) => {
    const server = createServer()
    server.once('error', () => resume(Effect.succeed(false)))
    server.listen(port, () => server.close(() => resume(Effect.succeed(true))))
    // Interruption closes a probe that is still bound.
    return Effect.sync(() => {
      if (server.listening) server.close()
    })
  })

/**
 * Find a free port in the uncommon range.
 * @returns A free port, or `undefined` when every random candidate was busy.
 */
export const findFreePort: Effect.Effect<number | undefined> = Effect.gen(
  function* () {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const port = rangeStart + Math.floor(Math.random() * rangeSize)
      if (yield* isPortFree(port)) return port
    }
    return undefined
  },
)
