/**
 * `specemit mcp serve [spec]`: serves an MCP endpoint over HTTP on a local
 * port, with one tool per selected operation, without generating a project.
 * It binds `127.0.0.1` only, answers `POST /mcp` and `GET /health`, runs until
 * interrupted, and frees the port when it stops. Selection and `--base-url`
 * behave as in `specemit mcp`; API credentials come from the environment
 * variables the tools declare and are never printed.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { UsageError } from '../errors'
import { Reporter } from '../services/reporter.service'
import { serveMcp } from '../services/mcp-serve'
import { SpecSource } from '../services/spec-source.service'
import { McpTarget } from '../targets'
import { withoutFormatting } from '../targets/format-files'
import { commandContext } from './context'
import { specArgument } from './inspect'
import { selectionFlags, selectionOverrides } from './mcp.flags'
import { resolveInput } from './resolve'
import { resolveMcpOptions } from './target-options'

/** Port used when `--port` is not given. */
const defaultPort = 8787

/** Interface the server binds; local only. */
const host = '127.0.0.1'

/** `mcp serve`-specific options, beside the shared selection flags. */
const serveFlags = {
  spec: specArgument,
  port: Flag.Int('port').pipe(
    Flag.withDescription(
      'Port to listen on; 0 picks a free one (default: 8787)',
    ),
    Flag.optional,
  ),
  ...selectionFlags,
}

/** `specemit mcp serve`. */
export const mcpServeCommand = Command.make(
  'serve',
  serveFlags,
  Effect.fn('cli.mcp.serve')(function* (flags) {
    const context = yield* commandContext()
    const reporter = yield* Reporter
    const port = Option.getOrElse(flags.port, () => defaultPort)
    if (port < 0 || port > 65535)
      return yield* new UsageError({
        detail: '--port must be between 0 and 65535.',
      })
    yield* reporter.intro('specemit mcp serve')
    const input = yield* resolveInput(flags.spec, context)
    const options = resolveMcpOptions(selectionOverrides(flags), context.config)
    const loaded = yield* reporter.task(
      'Validating specification',
      (yield* SpecSource).load(input, context.loadOptions),
    )
    const mcp = yield* McpTarget
    const { definition, notices } = yield* reporter.task(
      'Building MCP tools',
      withoutFormatting(mcp.served(loaded.canonical, options)),
    )
    yield* Effect.forEach(notices, (notice) => reporter.warn(notice), {
      discard: true,
    })
    yield* Effect.scoped(
      Effect.gen(function* () {
        const address = yield* serveMcp({
          definition,
          host,
          port,
          baseUrl: options.baseUrl,
        })
        const url = `http://${address.host}:${address.port}/mcp`
        yield* reporter.step(
          `Serving ${definition.tools.length} tools at ${url}`,
        )
        yield* reporter.result({
          command: 'mcp serve',
          lines: [`MCP endpoint: ${url}`, 'Press Ctrl+C to stop.'],
          data: {
            url,
            host: address.host,
            port: address.port,
            tools: definition.tools.length,
          },
        })
        // Runs until the run is interrupted; the scope then closes the server.
        return yield* Effect.never
      }),
    )
  }),
).pipe(
  Command.withDescription('Serve MCP tools over HTTP from a specification'),
  Command.withExamples([
    {
      command: 'specemit mcp serve ./openapi.json --port 8787',
      description: 'Serve every operation as an MCP tool',
    },
  ]),
)
