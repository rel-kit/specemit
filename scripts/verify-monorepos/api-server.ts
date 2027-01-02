/**
 * The local API the generated clients call. It answers every request with the
 * same pet and remembers what it was asked, so a check can prove that a call
 * left the SDK with the right method and path.
 */
import * as Effect from 'effect/Effect'
import { serveLocally } from './local-server'
import { petReply } from './project.files'

/**
 * Start the server on a free local port.
 * @returns Its URL and a function that returns and forgets the calls so far; it stops with the scope.
 */
export const startApi = Effect.gen(function* () {
  let calls: Array<string> = []
  const { url } = yield* serveLocally((request) => {
    calls.push(`${request.method} ${new URL(request.url).pathname}`)
    return Response.json(petReply)
  })
  const takeCalls = (): ReadonlyArray<string> => {
    const taken = calls
    calls = []
    return taken
  }
  return { url, takeCalls }
})
