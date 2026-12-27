/**
 * The platform contract the CLI runs on: the services `effect/cli` needs
 * (`FileSystem`, `Path`, `Terminal`, `Stdio`, `ChildProcessSpawner`) plus an
 * `HttpClient` for specification URLs and an `HttpListener` for `mcp serve`. `platform.node.ts` and
 * `platform.bun.ts` build it from each runtime's services and the fetch-based
 * HTTP client; `bin.ts` picks one, and specs build a test platform with the
 * same type.
 */
import * as FetchHttpClient from 'effect/http/FetchHttpClient'
import * as Layer from 'effect/Layer'
import type { HttpListener } from './http-listener.service'
import type { CliEnvironment, RuntimeServices } from './platform.types'
export type * from './platform.types'

/**
 * Complete a runtime's services with the fetch HTTP client.
 * @param services - The runtime's `FileSystem`, `Path`, `Terminal`, `Stdio` and `ChildProcessSpawner` Layer.
 * @param listener - The runtime's HTTP server, as an `HttpListener` Layer.
 * @returns The CLI platform Layer, with no remaining requirements.
 */
export const makePlatform = (
  services: RuntimeServices,
  listener: Layer.Layer<HttpListener>,
): Layer.Layer<CliEnvironment> =>
  Layer.mergeAll(services, FetchHttpClient.layer, listener)
