/**
 * The complete `specemit` command tree: the root command with its shared
 * options and every subcommand. `main.ts` runs it; specs drive it through
 * `Command.runWith` via `runWithSession`. The root handler runs `generate`
 * with nothing supplied, so bare `specemit` in a terminal asks for the input,
 * targets and output folder, and with a config file it generates from it;
 * without a terminal or config it fails with exit 2 naming what to pass.
 * `specemit --help` still prints help.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command } from 'effect/cli'
import { commandContextFrom } from './context'
import { convertCommand } from './convert'
import { docsCommand } from './docs'
import { generateCommand, generateRun } from './generate'
import { initCommand } from './init'
import { inspectCommand } from './inspect'
import { mcpCommand } from './mcp'
import { postmanCommand } from './postman'
import { previewCommand } from './preview'
import { rootCommand } from './root'
import { scalarCommand } from './scalar'
import { schemaCommand } from './schema'
import { sdkCommand } from './sdk'

/** `specemit` with all subcommands. */
export const specemitCommand = rootCommand.pipe(
  Command.withHandler(
    Effect.fn('cli.root')(function* (flags) {
      return yield* generateRun(
        Option.none(),
        [],
        yield* commandContextFrom(flags),
      )
    }),
  ),
  Command.withSubcommands([
    initCommand,
    generateCommand,
    sdkCommand,
    docsCommand,
    scalarCommand,
    postmanCommand,
    mcpCommand,
    convertCommand,
    inspectCommand,
    schemaCommand,
    previewCommand,
  ]),
)
