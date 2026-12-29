/**
 * The context a command handler receives from `commandContext`: shared flags
 * as parsed by `effect/cli`, the validated configuration, and the resolved
 * specification load options.
 */
import type * as Option from 'effect/Option'
import type { LoadedConfig } from '../services/config-file.types'
import type { LoadOptions } from '../services/spec-source.types'

/** Shared flags as `effect/cli` parses them from the root command. */
export type SharedFlagValues = {
  /** `--config`. */
  readonly config: Option.Option<string>
  /** `--out` / `-o`. */
  readonly out: Option.Option<string>
  /** Raw `--header` values; parse them before use and never print them. */
  readonly header: ReadonlyArray<string>
  /** `--timeout` in seconds. */
  readonly timeout: Option.Option<number>
  /** `--no-bundle`. */
  readonly noBundle: boolean
  /** `--force`. */
  readonly force: boolean
  /** `--dry-run`. */
  readonly dryRun: boolean
  /** `--verify`. */
  readonly verify: boolean
  /** `--no-format`. */
  readonly noFormat: boolean
  /** `--yes` / `-y`. */
  readonly yes: boolean
  /** `--json`. */
  readonly json: boolean
}

/** Everything a subcommand handler needs before resolving its own answers. */
export type CommandContext = {
  /** Shared flags. */
  readonly flags: SharedFlagValues
  /** Validated configuration; empty when no file exists. */
  readonly config: LoadedConfig['config']
  /** Path of the loaded configuration file, if any. */
  readonly configPath: LoadedConfig['path']
  /** Headers, timeout and bundling for `SpecSource.load`. */
  readonly loadOptions: LoadOptions
  /** Whether generated files are formatted: off with `--no-format` or `format: false` in the config, otherwise on. */
  readonly format: boolean
}
