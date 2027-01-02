/**
 * A `GeneratorRuntime` whose verifier sees the SDK with one type error added,
 * for the spec of the line numbers `--verify` reports. The rest is the live
 * runtime, and the error is found by the real compiler.
 */
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { GeneratorRuntime } from '../../src/targets/generator-runtime'

/**
 * Add a type error at the end of one file before it is checked.
 * @param file - Path of the SDK file.
 * @returns The runtime's Layer.
 */
export const withTypeErrorIn = (file: string) =>
  Layer.effect(
    GeneratorRuntime,
    Effect.map(GeneratorRuntime.make, (runtime) => ({
      ...runtime,
      verification: Layer.effect(
        VerificationService,
        Effect.map(VerificationService, (live) => ({
          ...live,
          verify: (files: Parameters<typeof live.verify>[0]) =>
            live.verify(
              files.map((item) =>
                item.path === file
                  ? {
                      ...item,
                      content: `${String(item.content)}const broken: string = 1\n`,
                    }
                  : item,
              ),
            ),
        })),
      ).pipe(Layer.provide(runtime.verification)),
    })),
  )
