import type { GenerationIssueServiceShape } from './GenerationIssueService.types'
export type { GenerationIssueServiceShape } from './GenerationIssueService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import { hasBlockingIssues } from '@specemit/sdk-generator-shared/types/issues'
import { GenerationIssueFailure } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { generatorSpans, withGeneratorSpan } from './GeneratorTracing'

/**
 * Enforce blocking generator diagnostics before rendering or writing output.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class GenerationIssueService extends Context.Service<
  GenerationIssueService,
  GenerationIssueServiceShape
>()('@specemit/sdk-generator/GenerationIssueService') {
  /**
   * Construct the stateless issue gate without inspecting a client during Layer acquisition.
   */
  static readonly make = Effect.succeed<GenerationIssueServiceShape>({
    /**
     * Stop generation when the parsed client contains a blocking issue.
     * @param client - Parsed generator client whose model and operation identities are preserved.
     * @param _config - Resolved configuration retained for compatibility even when this helper does not read it.
     * @returns Lazy completion for nonblocking diagnostics or GenerationIssueFailure retaining the complete existing issue list.
     */
    failOnBlockingIssues: Effect.fn(
      '@specemit/sdk-generator/GenerationIssueService.failOnBlockingIssues',
    )(
      function* (client, _config) {
        return yield* withGeneratorSpan(
          generatorSpans.issues,
          Effect.sync(() => {
            return hasBlockingIssues(client.issues)
          }).pipe(
            Effect.flatMap((blocking) =>
              blocking
                ? Effect.fail(
                    new GenerationIssueFailure({
                      issues: client.issues ?? [],
                      reason: 'blocking-issues',
                      stage: 'blocking-issues',
                    }),
                  )
                : Effect.void,
            ),
          ),
        )
      },
      (program) =>
        observeOperation(
          '@specemit/sdk-generator/GenerationIssueService.failOnBlockingIssues',
          program,
        ),
    ),
  }).pipe(Effect.map(GenerationIssueService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
