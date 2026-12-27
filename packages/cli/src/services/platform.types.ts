/**
 * Types for the CLI platform: the services every run needs and the Layer
 * shape a runtime supplies.
 */
import type { Command } from 'effect/cli'
import type * as HttpClient from 'effect/http/HttpClient'
import type * as Layer from 'effect/Layer'
import type { HttpListener } from './http-listener.service'

/** Services a run needs: `effect/cli`'s environment, an HTTP client and an HTTP listener. */
export type CliEnvironment =
  | Command.Environment
  | HttpClient.HttpClient
  | HttpListener

/** A runtime's own services, before the HTTP client is added. */
export type RuntimeServices = Layer.Layer<Command.Environment>
