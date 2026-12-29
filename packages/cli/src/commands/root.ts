/**
 * The `specemit` root command and the options every subcommand shares. The
 * shared flags are declared once on the root with `Command.withSharedFlags`,
 * so they are accepted before or after the subcommand name and appear in every
 * subcommand's `--help`; handlers read them with `yield* rootCommand`.
 * `app.ts` attaches the subcommands and the root handler, which enters the
 * interactive `generate` flow. Command definitions stay in `commands/`, so
 * services never depend on `effect/cli`.
 */
import { Command, Flag } from 'effect/cli'

/** Options shared by every subcommand. */
const sharedFlags = {
  config: Flag.String('config').pipe(
    Flag.withDescription(
      'Configuration file (default: specemit.config.{ts,mts,js,mjs,json} in the working directory)',
    ),
    Flag.optional,
  ),
  out: Flag.String('out').pipe(
    Flag.withAlias('o'),
    Flag.withDescription(
      'Output folder (default: ./specemit, or "out" in the config file)',
    ),
    Flag.optional,
  ),
  header: Flag.String('header').pipe(
    Flag.withAlias('H'),
    Flag.withDescription(
      'Header sent when fetching a specification URL, "Name: value"; repeatable; never saved',
    ),
    Flag.atLeast(0),
  ),
  timeout: Flag.Int('timeout').pipe(
    Flag.withDescription(
      'Seconds to wait for a specification URL (default: 30)',
    ),
    Flag.optional,
  ),
  noBundle: Flag.Boolean('no-bundle').pipe(
    Flag.withDescription(
      'Do not resolve external $refs; a specification that has them fails',
    ),
    Flag.withDefault(false),
  ),
  force: Flag.Boolean('force').pipe(
    Flag.withDescription(
      'Write even when target folders hold files Specemit did not create; those files are left as they are and are not adopted',
    ),
    Flag.withDefault(false),
  ),
  dryRun: Flag.Boolean('dry-run').pipe(
    Flag.withDescription(
      'Print the files that would be created, changed and deleted; write nothing',
    ),
    Flag.withDefault(false),
  ),
  verify: Flag.Boolean('verify').pipe(
    Flag.withDescription(
      'Type-check generated SDK, Scalar and MCP output with TypeScript (needs typescript resolvable; default: off)',
    ),
    Flag.withDefault(false),
  ),
  noFormat: Flag.Boolean('no-format').pipe(
    Flag.withDescription(
      'Write generated files as emitted, without formatting them; this wins over --format (default: formatted; or "format": false in the config)',
    ),
    Flag.withDefault(false),
  ),
  yes: Flag.Boolean('yes').pipe(
    Flag.withAlias('y'),
    Flag.withDescription(
      'Never prompt; missing answers fail with the flag that supplies them',
    ),
    Flag.withDefault(false),
  ),
  json: Flag.Boolean('json').pipe(
    Flag.withDescription(
      'Print one JSON result document to stdout and progress to stderr; never prompt',
    ),
    Flag.withDefault(false),
  ),
}

/** The root command with the shared options and no subcommands yet. */
export const rootCommand = Command.make('specemit').pipe(
  Command.withSharedFlags(sharedFlags),
  Command.withDescription(
    'Generate SDKs, docs, Scalar references, Postman collections and MCP servers from an OpenAPI specification.',
  ),
)
