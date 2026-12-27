import type {
  ResolvedOpenApiInput,
  OpenApiInputServiceShape,
} from './OpenApiInputService.types'
export type {
  ResolvedOpenApiInput,
  OpenApiInputServiceShape,
} from './OpenApiInputService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'

import $RefParser from '@apidevtools/json-schema-ref-parser'

import type { OpenApi } from '../../openapi/index'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import {
  hasGeneratorErrorTag,
  OpenApiInputError,
} from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { GeneratorPolicies } from './GeneratorPolicies'
import { generatorSpans, withGeneratorSpan } from './GeneratorTracing'

/**
 * Resolve inline documents or bundle local/remote JSON and YAML references under the input deadline.
 * @remarks ref-parser does not expose cooperative cancellation here. The executable worker's process scope supplies termination for long external loading.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class OpenApiInputService extends Context.Service<
  OpenApiInputService,
  OpenApiInputServiceShape
>()('@specemit/sdk-generator/OpenApiInputService') {
  /**
   * Acquire input policy, filesystem and path capabilities without resolving a source during Layer construction.
   */
  static readonly make = Effect.gen(function* () {
    const policies = yield* GeneratorPolicies
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path

    /**
     * Resolve existing filesystem paths while leaving remote input URLs unchanged.
     * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
     * @returns A lazy `Effect.Effect<string, PlatformError, never>`; execution and interruption belong to the caller's runtime.
     */
    const resolveLocation = (input: string) =>
      fs
        .exists(input)
        .pipe(Effect.map((exists) => (exists ? path.resolve(input) : input)))

    /**
     * Bundle OpenAPI references through ref-parser and translate loading failures into OpenApiInputError.
     * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
     * @returns A lazy `Effect.Effect<OpenApi, OpenApiInputError, never>`; execution and interruption belong to the caller's runtime.
     */
    const loadOpenApiSpec = Effect.fn(
      '@specemit/sdk-generator/OpenApiInputService.loadOpenApiSpec',
    )(
      function* (input: string) {
        return yield* Effect.gen(function* () {
          const absolutePathOrUrl = yield* resolveLocation(input)
          return yield* Effect.tryPromise({
            /**
             * Run the boundary operation so the owning Effect can translate its exception or rejection.
             * @returns A Promise resolving to `OpenApi`; rejections retain the boundary's error translation.
             */
            try: () =>
              $RefParser.bundle(
                absolutePathOrUrl,
                absolutePathOrUrl,
                {},
              ) as Promise<OpenApi>,
            /**
             * Translate the external failure into the owning domain’s typed error while retaining its cause.
             * @param cause - Original failure value retained for typed recovery and diagnostics.
             * @returns The `OpenApiInputError` result.
             */
            catch: (cause) =>
              new OpenApiInputError({
                cause,
                input: absolutePathOrUrl,
                message: 'Unable to load OpenAPI input.',
                reason: 'input-resolution-failed',
                stage: 'input',
              }),
          })
        }).pipe(
          Effect.mapError((cause) =>
            hasGeneratorErrorTag(cause, 'OpenApiInputError')
              ? cause
              : new OpenApiInputError({
                  cause,
                  input,
                  message: 'Unable to load OpenAPI input.',
                  reason: 'input-resolution-failed',
                  stage: 'input',
                }),
          ),
        )
      },
      (program) =>
        observeOperation(
          '@specemit/sdk-generator/OpenApiInputService.loadOpenApiSpec',
          program,
        ),
    )

    /**
     * Resolve a document from a source location or retain an already supplied object.
     * @param input - Local filename, remote URL or inline OpenAPI document.
     * @returns A lazy bundled document or OpenApiInputError for loading failures/deadlines; inline document validation remains with the parser or canonical ingestion boundary.
     */
    const resolve = Effect.fn(
      '@specemit/sdk-generator/OpenApiInputService.resolve',
    )(
      function* (input: Config['input']) {
        return yield* withGeneratorSpan(
          generatorSpans.input,
          (typeof input === 'string'
            ? loadOpenApiSpec(input)
            : Effect.succeed(input as unknown as ResolvedOpenApiInput)
          ).pipe(
            Effect.timeoutOrElse({
              duration: policies.inputTimeout,
              /**
               * Produce the domain failure associated with an elapsed operation deadline.
               * @returns A lazy `Effect.Effect<never, OpenApiInputError, never>`; execution and interruption belong to the caller's runtime.
               */
              orElse: () =>
                Effect.fail(
                  new OpenApiInputError({
                    cause: new Error('OpenAPI input resolution timed out.'),
                    input: typeof input === 'string' ? input : undefined,
                    message: 'OpenAPI input resolution timed out.',
                    reason: 'input-timeout',
                    stage: 'input',
                  }),
                ),
            }),
          ),
        )
      },
      (program) =>
        observeOperation(
          '@specemit/sdk-generator/OpenApiInputService.resolve',
          program,
        ),
    )

    return {
      resolve,
    } satisfies OpenApiInputServiceShape
  }).pipe(Effect.map(OpenApiInputService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
