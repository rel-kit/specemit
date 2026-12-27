/**
 * Serves a generated MCP runtime definition over HTTP for `specemit mcp serve`.
 * The handler is the existing runtime, `handleRuntimeMcpRequestEffect`: every
 * `POST /mcp` becomes a Web `Request`, runs the definition's tools against the
 * real API, and returns the Web `Response`; `GET /health` answers `ok`. The
 * API's credentials and base URL are read once through `effect/Config` from
 * the environment variable names the definition declares (`--base-url`
 * overrides `SPECEMIT_API_BASE_URL`); their values are never printed. The
 * server is bound by `HttpListener` in the caller's scope, so interruption
 * frees the port. A failing request answers 500 without internal details.
 */
import * as Config from 'effect/Config'
import * as Effect from 'effect/Effect'
import * as HttpServerRequest from 'effect/http/HttpServerRequest'
import * as HttpServerResponse from 'effect/http/HttpServerResponse'
import {
  handleRuntimeMcpRequestEffect,
  mcpRuntimeEnvironmentNames,
  type McpRuntimeDefinition,
} from '@specemit/sdk-generator-mcp'
import { HttpListener } from './http-listener.service'
import type { HttpApp, ListenAddress } from './http-listener.types'
import type { ServeMcpInput } from './mcp-serve.types'
export type * from './mcp-serve.types'

/**
 * Read the API credentials and base URL the definition's tools need.
 * @param definition - Runtime definition naming the variables.
 * @param baseUrl - `--base-url`, which wins over `SPECEMIT_API_BASE_URL`.
 * @returns Variable values that are set; never fails.
 */
const runtimeEnvironment = Effect.fn('McpServe.environment')(function* (
  definition: McpRuntimeDefinition,
  baseUrl: string | undefined,
) {
  const names = mcpRuntimeEnvironmentNames(definition)
  const entries = yield* Effect.forEach(names, (name) =>
    Config.option(Config.String(name)).pipe(
      Effect.map(
        (value) =>
          [name, value._tag === 'Some' ? value.value : undefined] as const,
      ),
      Effect.orElseSucceed(() => [name, undefined] as const),
    ),
  )
  return {
    ...Object.fromEntries(entries),
    ...(baseUrl === undefined ? {} : { SPECEMIT_API_BASE_URL: baseUrl }),
  }
})

/**
 * Build the request handler.
 * @param definition - Runtime definition to serve.
 * @param env - API environment from `runtimeEnvironment`.
 * @returns An application answering `/mcp`, `/health` and 404.
 */
const makeApp = (
  definition: McpRuntimeDefinition,
  env: Record<string, string | undefined>,
): HttpApp =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest
    const { pathname } = new URL(request.url, 'http://localhost')
    if (pathname === '/health') return HttpServerResponse.text('ok')
    if (pathname !== '/mcp')
      return HttpServerResponse.text('Not found', { status: 404 })
    const web = yield* HttpServerRequest.toWeb(request)
    const response = yield* handleRuntimeMcpRequestEffect(web, definition, {
      env,
    })
    return HttpServerResponse.fromWeb(response)
  }).pipe(
    Effect.catchCause(() =>
      Effect.succeed(
        HttpServerResponse.text('MCP request failed', { status: 500 }),
      ),
    ),
  )

/**
 * Start serving.
 * @param input - Definition, host, port and optional base URL.
 * @returns The bound address; `ServeFailed` when the port cannot be bound. Needs `Scope`: closing it stops the server and frees the port.
 */
export const serveMcp = Effect.fn('McpServe.serve')(function* (
  input: ServeMcpInput,
) {
  const listener = yield* HttpListener
  const env = yield* runtimeEnvironment(input.definition, input.baseUrl)
  const address: ListenAddress = yield* listener.listen(
    { host: input.host, port: input.port },
    makeApp(input.definition, env),
  )
  yield* Effect.logInfo('MCP server listening').pipe(
    Effect.annotateLogs({ host: address.host, port: address.port }),
  )
  return address
})
