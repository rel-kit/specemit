/**
 * The CLI spec harness. `testPlatform` builds the platform a run needs without
 * a terminal or the network: the real Node (or Bun) file system and path
 * services over temporary folders, `Stdio` that records stdout and stderr and
 * serves canned stdin, a stub terminal and process spawner, an
 * `HttpClient` that answers from a route table and records every request, and
 * Node's `HttpListener` (the only real network use, for the `mcp serve` and
 * `preview` specs).
 * `runCommand` drives the real command tree through `runWithSession` with
 * `Prompter.scripted` (or disabled) and `Reporter.json` (or plain).
 */
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as NodePath from '@effect/platform-node/NodePath'
import * as Effect from 'effect/Effect'
import { identity } from 'effect/Function'
import * as HttpClient from 'effect/http/HttpClient'
import * as HttpClientResponse from 'effect/http/HttpClientResponse'
import * as Layer from 'effect/Layer'
import * as ChildProcessSpawner from 'effect/process/ChildProcessSpawner'
import * as Sink from 'effect/Sink'
import * as Stdio from 'effect/Stdio'
import * as Stream from 'effect/Stream'
import * as Terminal from 'effect/Terminal'
import { fileURLToPath } from 'node:url'
import { runCli, runWithSession } from '../../src/main'
import { PreviewViewerFolder } from '../../src/preview/preview.viewer'
import { nodeHttpListener } from '../../src/services/http-listener.node'
import { Prompter } from '../../src/services/prompter.service'
import { Reporter } from '../../src/services/reporter.service'
import { WorkingDirectory } from '../../src/services/working-directory'
import type {
  HttpRoute,
  RecordedRequest,
  RunOptions,
  RunOutcome,
} from './harness.types'
export type * from './harness.types'
export { readText, snapshot, tempDir, writeFiles } from './files'

/**
 * Absolute path of a fixture under `packages/sdk-generator/fixtures`.
 * @param name - Fixture path relative to that folder.
 * @returns The absolute path.
 */
export const fixture = (name: string): string =>
  fileURLToPath(
    new URL(`../../../sdk-generator/fixtures/${name}`, import.meta.url),
  )

/**
 * A sink that appends decoded text to a buffer.
 * @param buffer - Destination.
 * @returns The sink used for stdout or stderr.
 */
const recordingSink = (buffer: Array<string>) =>
  Sink.forEach((chunk: string | Uint8Array) =>
    Effect.sync(() => {
      buffer.push(
        typeof chunk === 'string' ? chunk : new TextDecoder().decode(chunk),
      )
    }),
  )

/**
 * An HTTP client answering from a route table.
 * @param routes - Replies keyed by full URL.
 * @param requests - Receives every request.
 * @returns The client; unknown URLs answer 404.
 */
const routedClient = (
  routes: Readonly<Record<string, HttpRoute>>,
  requests: Array<RecordedRequest>,
) =>
  HttpClient.make((request, url) =>
    Effect.sync(() => {
      const headers = { ...request.headers }
      requests.push({ url: url.href, headers })
      const route = routes[url.href]
      const reply =
        typeof route === 'function'
          ? route(headers)
          : route ?? { status: 404, body: 'not found' }
      const init = { status: reply.status ?? 200, headers: reply.headers ?? {} }
      return HttpClientResponse.fromWeb(
        request,
        new Response(reply.body ?? '', init),
      )
    }),
  )

/** A terminal that is never read; commands use Clack, not `Terminal`. */
const stubTerminal = Terminal.make({
  columns: Effect.succeed(100),
  rows: Effect.succeed(40),
  readInput: Effect.die('the test terminal is not readable'),
  readLine: Effect.die('the test terminal is not readable'),
  display: () => Effect.void,
})

/**
 * Build a test platform and the buffers it records into.
 * @param options - Run options.
 * @returns The platform Layer and its recorded output.
 */
const testPlatform = (options: RunOptions) => {
  const stdout: Array<string> = []
  const stderr: Array<string> = []
  const requests: Array<RecordedRequest> = []
  const files =
    options.runtime === 'bun'
      ? Layer.merge(BunFileSystem.layer, BunPath.layer)
      : Layer.merge(NodeFileSystem.layer, NodePath.layer)
  const layer = Layer.mergeAll(
    files,
    Stdio.layerTest({
      stdout: () => recordingSink(stdout),
      stderr: () => recordingSink(stderr),
      stdin:
        options.stdin === undefined
          ? Stream.empty
          : Stream.make(new TextEncoder().encode(options.stdin)),
      stdinIsTerminal: Effect.succeed(options.terminal ?? false),
      stdoutIsTerminal: Effect.succeed(options.terminal ?? false),
    }),
    Layer.succeed(Terminal.Terminal, stubTerminal),
    options.spawner ??
      Layer.succeed(
        ChildProcessSpawner.ChildProcessSpawner,
        ChildProcessSpawner.make(() =>
          Effect.die('the test platform does not spawn processes'),
        ),
      ),
    Layer.succeed(
      HttpClient.HttpClient,
      routedClient(options.http ?? {}, requests),
    ),
    nodeHttpListener,
  )
  return { layer, stdout, stderr, requests }
}

/**
 * Run the CLI with scripted answers and a recording platform.
 * @param argv - Arguments after `specemit`.
 * @param options - Working directory, answers, reporter, stdin and HTTP routes.
 * @returns What the run printed and its exit code.
 */
export const runCommand = (argv: ReadonlyArray<string>, options: RunOptions) =>
  Effect.gen(function* () {
    const platform = testPlatform(options)
    const code = yield* runWithSession(argv, {
      prompter:
        options.prompter ??
        (options.answers
          ? Prompter.scripted(options.answers)
          : Prompter.disabled),
      reporter: options.json ? Reporter.json : Reporter.plain,
      ...(options.generators ? { generators: options.generators } : {}),
    }).pipe(
      Effect.provide(platform.layer),
      Effect.provideService(WorkingDirectory, options.cwd),
      options.viewer === undefined
        ? identity
        : Effect.provideService(PreviewViewerFolder, [options.viewer]),
    )
    const outcome: RunOutcome = {
      code,
      stdout: platform.stdout.join(''),
      stderr: platform.stderr.join(''),
      requests: platform.requests,
    }
    return outcome
  })

/**
 * Run the CLI entry with mode detection (no scripted answers).
 * @param argv - Arguments after `specemit`.
 * @param options - Working directory, terminal flag, stdin and HTTP routes.
 * @returns What the run printed and its exit code.
 */
export const runDetected = (argv: ReadonlyArray<string>, options: RunOptions) =>
  Effect.gen(function* () {
    const platform = testPlatform(options)
    const code = yield* runCli(argv).pipe(
      Effect.provide(platform.layer),
      Effect.provideService(WorkingDirectory, options.cwd),
    )
    return {
      code,
      stdout: platform.stdout.join(''),
      stderr: platform.stderr.join(''),
      requests: platform.requests,
    }
  })
