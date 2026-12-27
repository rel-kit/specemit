/**
 * Contract of the `HttpListener` service: bind a port with the platform HTTP
 * server and serve one application on it until the surrounding scope closes.
 */
import type * as Effect from 'effect/Effect'
import type { HttpServerRequest } from 'effect/http/HttpServerRequest'
import type { HttpServerResponse } from 'effect/http/HttpServerResponse'
import type * as Scope from 'effect/Scope'
import type { ServeFailed } from '../errors'

/** Where to listen. */
export type ListenOptions = {
  /** Interface to bind, such as `127.0.0.1`. */
  readonly host: string
  /** Port to bind; `0` asks the system for a free one. */
  readonly port: number
}

/** Where the server ended up listening. */
export type ListenAddress = {
  /** Bound host. */
  readonly host: string
  /** Bound port; the real one when `0` was requested. */
  readonly port: number
}

/** A request handler: answers one `HttpServerRequest` and never fails. */
export type HttpApp = Effect.Effect<
  HttpServerResponse,
  never,
  HttpServerRequest
>

/** Binds a port with the running platform's HTTP server. */
export type HttpListenerShape = {
  /**
   * Listen and serve.
   * @param options - Host and port.
   * @param app - Handler for every request.
   * @returns The bound address; the port is released when the scope closes (including on interruption). `ServeFailed` when it cannot bind.
   */
  readonly listen: (
    options: ListenOptions,
    app: HttpApp,
  ) => Effect.Effect<ListenAddress, ServeFailed, Scope.Scope>
}
