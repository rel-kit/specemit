/**
 * Options of the package verification, read with `effect/Config` from the
 * environment: `VERIFY_NODE` and `VERIFY_BUN` (the executables that run the
 * packed CLI; default `node` and `bun`), `VERIFY_SKIP_BUILD` (`true` packs the
 * existing `dist/`), `VERIFY_REGISTRY` (an npm registry URL for the install)
 * and `PATH`, from which every folder under the repository is removed so the
 * packed CLI can never find a workspace binary by accident. `loadVerifyOptions`
 * is the only reader; services receive the decoded record.
 */
import * as Config from 'effect/Config'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import type { VerifyOptions } from './verify.config.types'
export type * from './verify.config.types'

const options = Config.all({
  nodeCommand: Config.String('VERIFY_NODE').pipe(Config.withDefault('node')),
  bunCommand: Config.String('VERIFY_BUN').pipe(Config.withDefault('bun')),
  skipBuild: Config.Boolean('VERIFY_SKIP_BUILD').pipe(
    Config.withDefault(false),
  ),
  registry: Config.option(Config.String('VERIFY_REGISTRY')),
  path: Config.String('PATH').pipe(Config.withDefault('')),
})

/**
 * Decode the verification options from the environment.
 * @param repository - Absolute repository root; `PATH` entries under it are dropped.
 * @returns The options, or a `ConfigError` for an unreadable variable.
 */
export const loadVerifyOptions = (
  repository: string,
): Effect.Effect<VerifyOptions, Config.ConfigError> =>
  Effect.map(options, (value) => ({
    nodeCommand: value.nodeCommand,
    bunCommand: value.bunCommand,
    skipBuild: value.skipBuild,
    registry: Option.getOrUndefined(value.registry),
    isolatedPath: value.path
      .split(':')
      .filter((entry) => entry !== '' && !entry.startsWith(repository))
      .join(':'),
  }))
