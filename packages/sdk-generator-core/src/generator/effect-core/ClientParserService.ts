import type { ClientParserServiceShape } from './ClientParserService.types'
export type { ClientParserServiceShape } from './ClientParserService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'

import { parse } from '../../openapi/index'
import { describeParseFailure } from '../../openapi/common/parser/parseLocation'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import { postProcessClient } from '../../openapi/common/utils/postprocess'
import { ParseError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { generatorSpans, withGeneratorSpan } from './GeneratorTracing'
import type { ResolvedOpenApiInput } from './OpenApiInputService'

/**
 * Parse OpenAPI v2/v3 into generator models and operations with existing postprocessing rules.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class ClientParserService extends Context.Service<
  ClientParserService,
  ClientParserServiceShape
>()('@specemit/sdk-generator/ClientParserService') {
  /**
   * Construct the stateless parser capability without parsing a document during Layer acquisition.
   */
  static readonly make = Effect.succeed<ClientParserServiceShape>({
    /**
     * Parse and postprocess one document, retaining generation-option diagnostics.
     * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
     * @param config - Resolved generator options, including callbacks and naming behavior.
     * @returns A lazy client model or ParseError for a parser exception; CPU-bound parsing remains within the owning worker boundary.
     */
    parseClient: Effect.fn(
      '@specemit/sdk-generator/ClientParserService.parseClient',
    )(
      function* (openApi, config) {
        return yield* withGeneratorSpan(
          generatorSpans.parse,
          Effect.try({
            /**
             * Run the boundary operation so the owning Effect can translate its exception or rejection.
             * @returns The `Client` result.
             */
            try: () => {
              const client = postProcessClient(
                parse(openApi, config),
                config.grouping,
              )
              const generationOptions = config.generationOptions
              client.generationOptions = generationOptions
              client.issues = [
                ...(client.issues ?? []),
                ...generationOptions.outputLanguage.issues,
              ]

              return client
            },
            /**
             * Translate the parser exception into a ParseError whose message names the reason and, when known, the contract location.
             * @param cause - Original failure value retained for typed recovery and diagnostics.
             * @returns The `ParseError` result.
             */
            catch: (cause) => {
              const failure = describeParseFailure(
                cause instanceof Error ? cause : new Error(String(cause)),
              )
              return new ParseError({
                cause,
                message: failure.message,
                pointer: failure.pointer,
                reason: 'parse-failed',
                stage: 'parse',
              })
            },
          }),
        )
      },
      (program) =>
        observeOperation(
          '@specemit/sdk-generator/ClientParserService.parseClient',
          program,
        ),
    ),
  }).pipe(Effect.map(ClientParserService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
