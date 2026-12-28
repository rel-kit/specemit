/**
 * The `RunSettings` service: the repository folders and the decoded flags of
 * one run, built once from the command line when the program starts. A bad
 * flag fails the Layer, before any download or CLI process; every other
 * service reads this record instead of `process.argv`, which keeps
 * `parseFlags` the only reader of the command line and lets tests supply
 * settings directly with `settingsFor`.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { parseFlags } from './flags'
import type { RunFlags } from './flags.types'
import type { RunSettingsShape } from './run-settings.types'
export type * from './run-settings.types'

/** This file lives in `<repository>/scripts/validate-real-world/`. */
const repository = path.resolve(import.meta.dirname, '..', '..')

/**
 * Pair flags with the repository folders.
 * @param flags - The decoded flags; a relative `out` is resolved against the repository root.
 * @returns The settings record.
 */
export const settingsFor = (flags: RunFlags): RunSettingsShape => {
  const cliPackage = path.join(repository, 'packages', 'cli')
  return {
    repository,
    cliPackage,
    cliBin: path.join(cliPackage, 'dist', 'bin.js'),
    outDir: path.resolve(repository, flags.out),
    flags,
  }
}

/** Provides the folders and flags of the current run. */
export class RunSettings extends Context.Service<
  RunSettings,
  RunSettingsShape
>()('specemit/real-world/RunSettings') {
  /**
   * Decode the command line into settings.
   * @param argv - The arguments after the script name.
   * @returns The settings; fails with `FlagsInvalid`.
   */
  static readonly make = (argv: ReadonlyArray<string>) =>
    Effect.map(parseFlags(argv), (flags) => RunSettings.of(settingsFor(flags)))

  /**
   * The live Layer.
   * @param argv - The arguments after the script name.
   * @returns A Layer that fails at startup when a flag is invalid.
   */
  static readonly layer = (argv: ReadonlyArray<string>) =>
    Layer.effect(this, this.make(argv))
}
