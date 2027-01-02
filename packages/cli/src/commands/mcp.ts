/**
 * `specemit mcp [spec]`: generates a standalone MCP server project into
 * `<out>/mcp/`, with one tool per selected operation. Options resolve flag →
 * `mcp` block in the config → default (`stdio`, all operations, no Dockerfile).
 * `--group-by` resolves flag → `sdk.groupBy` in the config → `path` and
 * decides the layout of the SDK embedded under `src/sdk/`.
 * `--allow-large` accepts a selection of more than 100 tools, up to the fixed
 * limit of 500. An operation that cannot become a tool is skipped with a
 * warning unless `--strict` or `--operation` names it. The
 * `serve` subcommand (`mcp-serve.ts`) serves the same tools without writing a
 * project.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { McpTarget } from '../targets'
import { McpTransport } from '../targets/mcp.schemas'
import { commandContext } from './context'
import { groupByFlag } from './group-by.flag'
import { specArgument } from './inspect'
import { selectionFlags, selectionOverrides } from './mcp.flags'
import { mcpServeCommand } from './mcp-serve'
import { runTargets } from './run-targets'
import { resolveMcpOptions } from './target-options'

/** `mcp`-specific options, beside the shared selection flags. */
const mcpFlags = {
  spec: specArgument,
  transport: Flag.Literals('transport', McpTransport.literals).pipe(
    Flag.withDescription('Transport the project starts with (default: stdio)'),
    Flag.optional,
  ),
  name: Flag.String('name').pipe(
    Flag.withDescription(
      'Project and server name, lower-case with hyphens (default: the API title as a slug, followed by -mcp)',
    ),
    Flag.optional,
  ),
  ...selectionFlags,
  dockerfile: Flag.Boolean('dockerfile').pipe(
    Flag.withDescription('Add a Dockerfile to the project (default: off)'),
    Flag.optional,
  ),
  allowLarge: Flag.Boolean('allow-large').pipe(
    Flag.withDescription(
      'Accept a selection of more than 100 tools; 500 is the fixed limit (default: off)',
    ),
    Flag.optional,
  ),
  groupBy: groupByFlag,
}

/** `specemit mcp`. */
export const mcpCommand = Command.make(
  'mcp',
  mcpFlags,
  Effect.fn('cli.mcp')(function* (flags) {
    const context = yield* commandContext()
    const mcp = yield* McpTarget
    const options = resolveMcpOptions(
      {
        ...selectionOverrides(flags),
        transport: Option.getOrUndefined(flags.transport),
        name: Option.getOrUndefined(flags.name),
        dockerfile: Option.getOrUndefined(flags.dockerfile),
        allowLarge: Option.getOrUndefined(flags.allowLarge),
        groupBy: Option.getOrUndefined(flags.groupBy),
      },
      context.config,
    )
    yield* runTargets({
      command: 'mcp',
      targets: ['mcp'],
      label: 'the MCP server',
      spec: flags.spec,
      context,
      mcp: options,
      plan: (canonical, run, layout) =>
        Effect.map(
          mcp.plan(canonical, { ...options, ...layout.mcp }, run),
          (plan) => [plan],
        ),
    })
  }),
).pipe(
  Command.withDescription('Generate an MCP server project'),
  Command.withExamples([
    {
      command: 'specemit mcp ./openapi.json --read-only --tag pets',
      description: 'Only read operations tagged pets',
    },
  ]),
  Command.withSubcommands([mcpServeCommand]),
)
