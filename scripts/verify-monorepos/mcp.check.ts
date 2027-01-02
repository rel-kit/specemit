/**
 * Starts the generated MCP package with its own `start` script and makes one
 * tool call over HTTP. The port and the API address come from the package's
 * `.env`, so the check also proves that the start command loads that file.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Schedule from 'effect/Schedule'
import * as ChildProcess from 'effect/process/ChildProcess'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { CheckFailed } from '../verify-cli-package/verify.errors'
import { serveLocally } from './local-server'
import { petReply } from './project.files'
import type { McpRun } from './mcp.types'

/** Name of this check in failures. */
const check = 'MCP tool call'

/** A local port that was just free: the server that found it has stopped. */
const freePort = Effect.scoped(
  Effect.map(
    serveLocally(() => new Response()),
    ({ port }) => port,
  ),
)

/**
 * Make one HTTP request.
 * @param url - Address.
 * @param init - Method, headers and body.
 * @returns The body; `CheckFailed` when it fails or is not successful.
 */
const request = (url: string, init?: RequestInit) =>
  Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch(url, { ...init, signal })
      const body = await response.text()
      if (!response.ok) throw new Error(`${response.status} ${body}`)
      return body
    },
    catch: (cause) => new CheckFailed({ check, detail: `${url}: ${cause}` }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: '10 seconds',
      orElse: () =>
        Effect.fail(new CheckFailed({ check, detail: `${url}: timed out` })),
    }),
  )

/** The tool call an MCP client would send. */
const toolCall: RequestInit = {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  },
  body: JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'getPetById', arguments: { petId: 7 } },
  }),
}

/**
 * Start the MCP package and call one tool.
 * @param run - Package folder, command, environment and API address.
 * @returns Nothing; `CheckFailed` when it does not start or the answer does not hold the pet. The server is stopped either way.
 */
export const callMcpTool = Effect.fn('Monorepos.callMcpTool')(
  function* ({ folder, command, env, apiUrl }: McpRun) {
    const fs = yield* FileSystem.FileSystem
    const spawner = yield* ChildProcessSpawner
    const port = yield* freePort
    const url = `http://127.0.0.1:${port}`
    yield* fs.writeFileString(
      path.join(folder, '.env'),
      `SPECEMIT_API_BASE_URL=${apiUrl}\nSPECEMIT_MCP_PORT=${port}\n`,
    )
    yield* spawner.spawn(
      ChildProcess.make(command, ['run', 'start'], {
        cwd: folder,
        env,
        extendEnv: true,
        stdin: 'ignore',
        stdout: 'ignore',
        stderr: 'ignore',
      }),
    )
    yield* request(`${url}/health`).pipe(
      Effect.retry(Schedule.spaced('250 millis')),
      Effect.timeoutOrElse({
        duration: '30 seconds',
        orElse: () =>
          Effect.fail(
            new CheckFailed({ check, detail: `nothing listens on ${url}` }),
          ),
      }),
    )
    const reply = yield* request(`${url}/mcp`, toolCall)
    if (!reply.includes(`"name":"${petReply.name}"`))
      return yield* new CheckFailed({ check, detail: reply })
  },
  Effect.scoped,
  Effect.catchTag('PlatformError', (error) =>
    Effect.fail(new CheckFailed({ check, detail: error.message })),
  ),
)
