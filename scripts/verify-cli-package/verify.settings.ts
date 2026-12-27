/**
 * The `VerifySettings` service: the repository location and the decoded
 * environment options, built once when the program starts. A bad option fails
 * the Layer (startup), before any step runs; services read the record instead
 * of the environment, which keeps `effect/Config` the only reader.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { loadVerifyOptions } from './verify.config'
import type { VerifySettingsShape } from './verify.settings.types'
export type * from './verify.settings.types'

/** This file lives in `<repository>/scripts/verify-cli-package/`. */
const repository = path.resolve(import.meta.dirname, '..', '..')

/** Provides the repository root and the decoded options. */
export class VerifySettings extends Context.Service<
  VerifySettings,
  VerifySettingsShape
>()('specemit/verify/VerifySettings') {
  /** Decode the options and pair them with the repository folders. */
  static readonly make = Effect.gen(function* () {
    const options = yield* loadVerifyOptions(repository)
    return VerifySettings.of({
      repository,
      cliPackage: path.join(repository, 'packages', 'cli'),
      options,
    })
  })

  /** The live Layer; fails at startup when an option is invalid. */
  static readonly layer = Layer.effect(this, this.make)
}
