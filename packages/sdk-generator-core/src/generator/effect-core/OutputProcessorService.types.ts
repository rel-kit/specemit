import type * as Effect from 'effect/Effect'

import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { OutputProcessorError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

/**
 * Fixed command, argument construction and display name for one formatter or linter.
 */
export interface OutputProcessor {
  /**
   * Construct command arguments for the generated output path without invoking a shell.
   * @param path - Generated destination directory passed directly as a process argument.
   * @returns Ordered arguments for this formatter or linter.
   */
  readonly args: (path: string) => ReadonlyArray<string>

  /**
   * Command retained by the SDK generation contract.
   */
  readonly command: string

  /**
   * Name retained by the SDK generation contract.
   */
  readonly name: string
}

/**
 * Sequential formatter/linter execution with bounded deadlines and scoped children.
 */
export interface OutputProcessorServiceShape {
  /**
   * Run the selected formatter, then the selected linter, against generated output.
   * @param config - Resolved generator options, including callbacks and naming behavior.
   * @returns Lazy completion or OutputProcessorError for a spawn, nonzero exit or deadline failure; processing stops at the first failure.
   */
  readonly process: (
    config: Config,
  ) => Effect.Effect<void, OutputProcessorError>
}
