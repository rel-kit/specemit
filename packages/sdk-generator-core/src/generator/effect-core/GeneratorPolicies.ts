import type { GeneratorPoliciesShape } from './GeneratorPolicies.types'
export type { GeneratorPoliciesShape } from './GeneratorPolicies.types'
import * as Context from 'effect/Context'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Config from 'effect/Config'
import * as Schema from 'effect/Schema'

/**
 * Runtime domain representation for SDK generation.
 */
export class GeneratorPolicies extends Context.Service<
  GeneratorPolicies,
  GeneratorPoliciesShape
>()('@specemit/sdk-generator/GeneratorPolicies') {
  /**
   * Acquire the dependencies and invocation-owned state for SDK generation.
   * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
   */
  static readonly make = Effect.gen(function* () {
    const inputTimeout = yield* Config.Duration('SPECEMIT_INPUT_TIMEOUT').pipe(
      Config.withDefault(Duration.seconds(30)),
    )
    const outputProcessorTimeout = yield* Config.Duration(
      'SPECEMIT_OUTPUT_TIMEOUT',
    ).pipe(Config.withDefault(Duration.minutes(1)))
    const runConcurrency = yield* Config.schema(
      Schema.Int.check(Schema.isGreaterThan(0)),
      'SPECEMIT_RUN_CONCURRENCY',
    ).pipe(Config.withDefault(1))
    return GeneratorPolicies.of({
      inputTimeout,
      outputProcessorTimeout,
      runConcurrency,
    })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
