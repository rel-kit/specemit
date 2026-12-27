/**
 * C12 module contract used by configuration normalization.
 */
export type C12Module = typeof import('c12')

/** Fresh c12 resolution contract, shared by live discovery and deterministic test Layers. */
export interface ConfigurationServiceShape {
  /**
   * Discover configuration and preserve legacy shallow overrides, order and callbacks.
   * @param userConfig - Programmatic overrides or an ordered array of standalone client configurations.
   * @param loadFromFile - Enable executable c12 discovery; canonical generation passes false.
   * @returns Lazy frozen configurations or ConfigError; each execution reads current configuration.
   * @remarks c12 evaluation cannot abort synchronous user code; executable server workflows disable it.
   */
  readonly resolve: (
    userConfig: UserConfig,
    loadFromFile?: boolean,
  ) => Effect.Effect<Config[], ConfigError>
}
import type * as Effect from 'effect/Effect'
import type { ConfigError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import type {
  Config,
  UserConfig,
} from '@specemit/sdk-generator-shared/types/config'
