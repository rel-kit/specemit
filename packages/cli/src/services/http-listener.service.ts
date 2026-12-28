/**
 * The `HttpListener` service: how `mcp serve` and `preview` bind a port. The
 * Node and Bun platform modules each provide the Layer built on their own HTTP
 * server (`NodeHttpServer`, `BunHttpServer`), so the commands never import a
 * runtime. The server lives in the caller's `Scope`: closing it, or
 * interrupting the run, stops accepting connections and frees the port.
 */
import * as Context from 'effect/Context'
import type { HttpListenerShape } from './http-listener.types'
export type * from './http-listener.types'

/** Binds a port and serves a handler; see `HttpListenerShape`. */
export class HttpListener extends Context.Service<
  HttpListener,
  HttpListenerShape
>()('specemit/cli/HttpListener') {}
