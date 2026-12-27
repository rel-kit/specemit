/**
 * `HttpListener` over Node's `http` server through `@effect/platform-node`.
 * Loaded only by `platform.node.ts` (and the Node-based spec platform), so the
 * Bun build never imports it. A bind failure such as "address in use" becomes
 * `ServeFailed`; the server closes with the caller's scope.
 */
import * as NodeHttpServer from '@effect/platform-node/NodeHttpServer'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import type * as Scope from 'effect/Scope'
import { createServer } from 'node:http'
import type { ServeFailed } from '../errors'
import { bindFailed, boundAddress } from './http-listener.address'
import { HttpListener } from './http-listener.service'
import type {
  HttpApp,
  ListenAddress,
  ListenOptions,
} from './http-listener.types'

/** Node's listener Layer. */
export const nodeHttpListener = Layer.succeed(HttpListener, {
  listen: Effect.fn('HttpListener.node.listen')(function* (
    options: ListenOptions,
    app: HttpApp,
  ): Effect.fn.Return<ListenAddress, ServeFailed, Scope.Scope> {
    const server = yield* NodeHttpServer.make(() => createServer(), {
      host: options.host,
      port: options.port,
    }).pipe(Effect.mapError(bindFailed(options)))
    yield* server.serve(app)
    return boundAddress(options, server.address)
  }),
})
