/**
 * Processes the package specs start: a local API that records what it receives,
 * MCP servers over stdio and HTTP, and plain commands. Every one is scoped, so
 * it is stopped when the spec ends, also after a failure.
 */
import { execFile, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { text } from 'node:stream/consumers'
import * as Effect from 'effect/Effect'
import * as Schedule from 'effect/Schedule'
import type { LocalApi, ReceivedRequest, ToolCall } from './workspace.types'

/** Environment of a child process: only what finding the programs needs. */
const baseEnvironment = { PATH: process.env.PATH, HOME: process.env.HOME }

/**
 * Start a local API on a free port.
 * @param answer - JSON value returned for a method and path.
 * @returns A scoped Effect yielding its base URL and the requests it received so far.
 */
export const localApi = (answer: (request: string) => object) =>
  Effect.acquireRelease(
    Effect.callback<LocalApi>((resume) => {
      const received: ReceivedRequest[] = []
      const server = createServer(async (request, response) => {
        const method = request.method ?? ''
        const url = request.url ?? ''
        const boundary = /boundary=(.+)$/.exec(
          request.headers['content-type'] ?? '',
        )?.[1]
        const body = await text(request)
        received.push({
          method,
          url,
          credential: request.headers['x-report-key']?.toString(),
          body: boundary ? body.replaceAll(boundary, 'boundary') : body,
        })
        response.setHeader('content-type', 'application/json')
        response.end(JSON.stringify(answer(`${method} ${url.split('?')[0]}`)))
      })
      server.listen(0, '127.0.0.1', () => {
        const address = server.address()
        const port = typeof address === 'object' ? address?.port : undefined
        resume(
          Effect.succeed({
            url: `http://127.0.0.1:${port}`,
            received,
            /**
             * Close the server and its open connections.
             * @returns Nothing.
             */
            stop: () => {
              server.closeAllConnections()
              server.close()
            },
          }),
        )
      })
    }),
    ({ stop }) => Effect.sync(stop),
  )

/**
 * Find a free local port.
 * @returns A lazy Effect yielding a port that was free a moment ago.
 */
export const freePort = Effect.scoped(
  Effect.map(
    localApi(() => ({})),
    ({ url }) => new URL(url).port,
  ),
)

/**
 * Run a command to its end.
 * @param command - Program.
 * @param args - Arguments.
 * @param cwd - Working folder.
 * @returns A lazy Effect yielding standard output; a failing command is a defect with its output.
 */
export const run = (command: string, args: readonly string[], cwd: string) =>
  Effect.callback<string>((resume) => {
    const child = execFile(
      command,
      [...args],
      { cwd, env: baseEnvironment },
      (error, stdout, stderr) =>
        resume(
          error
            ? Effect.die(new Error(`${error.message}\n${stdout}${stderr}`))
            : Effect.succeed(stdout),
        ),
    )
    return Effect.sync(() => child.kill())
  })

/** Requests every conversation with a server starts with. */
const openingRequests = [
  {
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'spec', version: '1.0.0' },
    },
  },
  { method: 'tools/list', params: {} },
]

/**
 * List an MCP server's tools over stdio and call some.
 * @param command - Command line that starts the server, without quotes.
 * @param cwd - Folder of the server's package.
 * @param environment - Variables added for the server.
 * @param calls - Tool calls, made one after another.
 * @returns A lazy Effect yielding the JSON-RPC results: the tool list, then one per call.
 */
export const talk = (
  command: string,
  cwd: string,
  environment: Readonly<Record<string, string>>,
  calls: readonly ToolCall[],
) =>
  Effect.callback<object[]>((resume) => {
    const [program = '', ...args] = command.split(' ')
    const child = spawn(program, args, {
      cwd,
      env: { ...baseEnvironment, ...environment },
    })
    const requests = [
      ...openingRequests,
      ...calls.map((params) => ({ method: 'tools/call', params })),
    ]
    const results: object[] = []
    let errors = ''
    let pending = ''
    /**
     * Send the request that follows the answers so far, or finish.
     * @returns Nothing; the last answer completes the Effect.
     */
    const next = (): void => {
      const request = requests[results.length]
      if (request)
        child.stdin.write(
          `${JSON.stringify({ jsonrpc: '2.0', id: results.length, ...request })}\n`,
        )
      else resume(Effect.succeed(results.slice(1)))
    }
    child.stderr.on('data', (chunk) => (errors += chunk))
    child.stdout.on('data', (chunk) => {
      const lines = `${pending}${chunk}`.split('\n')
      pending = lines.pop() ?? ''
      for (const line of lines) {
        const message = JSON.parse(line)
        if (message.id === undefined) continue
        results.push(message.result ?? message.error)
        if (results.length === 1)
          child.stdin.write(
            '{"jsonrpc":"2.0","method":"notifications/initialized"}\n',
          )
        next()
      }
    })
    child.once('exit', (code) =>
      resume(Effect.die(new Error(`Server exited with ${code}: ${errors}`))),
    )
    next()
    return Effect.sync(() => child.kill())
  }).pipe(Effect.timeout('30 seconds'), Effect.orDie)

/**
 * Start a server over HTTP and wait until it answers.
 * @param command - Command line that starts the server, without quotes.
 * @param cwd - Folder of the server's package, which holds its `.env`.
 * @param port - Port the health check is expected on.
 * @returns A scoped Effect yielding the health check's text; the server is stopped with the scope.
 */
export const health = (command: string, cwd: string, port: string) =>
  Effect.gen(function* () {
    const [program = '', ...args] = command.split(' ')
    yield* Effect.acquireRelease(
      Effect.sync(() =>
        spawn(program, args, { cwd, env: baseEnvironment, stdio: 'ignore' }),
      ),
      (child) => Effect.sync(() => child.kill('SIGKILL')),
    )
    return yield* Effect.tryPromise(() =>
      fetch(`http://127.0.0.1:${port}/health`).then((reply) => reply.text()),
    ).pipe(
      Effect.retry({ times: 100, schedule: Schedule.spaced('200 millis') }),
    )
  })
