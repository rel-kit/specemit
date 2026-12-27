/**
 * `HttpListener` over `Bun.serve` through `@effect/platform-bun`. Loaded only
 * by `platform.bun.ts`, so the Node build never imports it. A bind failure
 * such as "address in use" becomes `ServeFailed`; the server stops with the
 * caller's scope.
 */
import * as BunHttpServer from '@effect/platform-bun/BunHttpServer'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import type * as Scope from 'effect/Scope'
import type { ServeFailed } from '../errors'
import { bindFailed, boundAddress } from './http-listener.address'
import { HttpListener } from './http-listener.service'
import type {
  HttpApp,
  ListenAddress,
  ListenOptions,
} from './http-listener.types'

/** Bun's listener Layer. */
export const bunHttpListener = Layer.succeed(HttpListener, {
  listen: Effect.fn('HttpListener.bun.listen')(function* (
    options: ListenOptions,
    app: HttpApp,
  ): Effect.fn.Return<ListenAddress, ServeFailed, Scope.Scope> {
    const server = yield* BunHttpServer.make({
      hostname: options.host,
      port: options.port,
    }).pipe(
      Effect.mapError(bindFailed(options)),
      // Bun throws a busy port from `Bun.serve`, which surfaces as a defect.
      Effect.catchDefect((defect) =>
        defect instanceof Error
          ? Effect.fail(bindFailed(options)(defect))
          : Effect.die(defect),
      ),
    )
    yield* server.serve(app)
    return boundAddress(options, server.address)
  }),
})
