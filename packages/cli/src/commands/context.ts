/**
 * The per-command context every handler starts from: the shared flags parsed
 * by the root command, the loaded configuration file, and the specification
 * load options (headers, timeout, bundling) and the formatting switch, each
 * resolved flag → config → default.
 * `--header` values are parsed here into `Redacted` headers; a malformed one is
 * a `UsageError` (exit 2) that names the header but not its value.
 */
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { UsageError } from '../errors'
import { ConfigFile } from '../services/config-file.service'
import type { LoadConfigOptions } from '../services/config-file.types'
import { parseHeader } from '../services/spec-source.origin'
import { rootCommand } from './root'
import type { CommandContext, SharedFlagValues } from './context.types'
export type * from './context.types'

/** Seconds to wait for a specification URL when neither flag nor config sets it. */
const defaultTimeoutSeconds = 30

/**
 * Build the context from shared flags already in hand.
 * @param flags - The shared flags, as a command received them.
 * @param options - Whether a missing `--config` file is allowed (only `init`, which creates it).
 * @returns The context; fails with `ConfigInvalid` or `UsageError` (exit 2).
 */
export const commandContextFrom = Effect.fn('cli.commandContextFrom')(
  function* (
    flags: SharedFlagValues,
    options: LoadConfigOptions = { allowMissing: false },
  ) {
    const configFile = yield* ConfigFile
    const loaded = yield* configFile.load(flags.config, options)
    const headers = yield* Effect.forEach(flags.header, parseHeader)
    const timeout = Option.getOrElse(
      Option.orElse(flags.timeout, () =>
        Option.fromNullishOr(loaded.config.timeout),
      ),
      () => defaultTimeoutSeconds,
    )
    if (timeout <= 0)
      return yield* new UsageError({
        detail: '--timeout must be a positive number of seconds.',
      })
    const context: CommandContext = {
      flags,
      config: loaded.config,
      configPath: loaded.path,
      loadOptions: {
        headers,
        timeout: Duration.seconds(timeout),
        bundle: !flags.noBundle && loaded.config.bundle !== false,
      },
      format: !flags.noFormat && loaded.config.format !== false,
    }
    return context
  },
)

/**
 * Read the shared flags from the root command and build the context.
 * @param options - Whether a missing `--config` file is allowed (only `init`, which creates it).
 * @returns The context; fails with `ConfigInvalid` or `UsageError` (exit 2).
 */
export const commandContext = Effect.fn('cli.commandContext')(function* (
  options: LoadConfigOptions = { allowMissing: false },
) {
  return yield* commandContextFrom(yield* rootCommand, options)
})
