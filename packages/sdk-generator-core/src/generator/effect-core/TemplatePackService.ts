/**
 * Loads the TypeScript SDK Handlebars templates and caches compiled, isolated
 * template packs per service-name pattern. Template files are found through
 * `AssetLocator` (captured when the Layer is built) and read through the
 * platform `FileSystem`, so a relocated asset root or a Node file system can be
 * supplied by the caller. Read and registration failures surface as
 * `TemplateRegistrationError`; failed cache entries expire immediately.
 */
import type {
  TemplatePackOptions,
  TemplatePackServiceShape,
} from './TemplatePackService.types'
export type {
  TemplatePackOptions,
  TemplatePackServiceShape,
} from './TemplatePackService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { AssetLocator } from '@specemit/sdk-generator-shared/asset-locator.service'
import { ArtifactWorkflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import {
  typescriptTemplatePack,
  typescriptTemplateSourceUrls,
  typescriptTemplateSourceIdentity,
} from '@specemit/sdk-generator-templates'
import { fileURLToPath } from 'node:url'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Cache from 'effect/Cache'
import * as Exit from 'effect/Exit'
import * as FileSystem from 'effect/FileSystem'

import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { Templates } from '../generate/utils/handlebars'
import { TemplateRegistrationError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { generatorSpans, withGeneratorSpan } from './GeneratorTracing'

/**
 * Freeze the compiled pack and core-template table before sharing a successful cache entry.
 * @param templates - Compiled Handlebars pack isolated to its owning invocation.
 * @returns The same template pack with its public tables frozen; its closures retain an isolated Handlebars instance.
 */
const freezeTemplates = (templates: Templates): Templates => {
  Object.freeze(templates.core)
  return Object.freeze(templates)
}

/**
 * Describe the template-load failure, naming a missing asset when the locator reported one.
 * @param cause - Locator or file-system failure retained as the error cause.
 * @returns The established message, extended with the locator's asset message for `ArtifactWorkflowError`.
 */
const templateLoadMessage = (cause: object): string =>
  cause instanceof ArtifactWorkflowError
    ? `Unable to load TypeScript SDK templates. ${cause.message}`
    : 'Unable to load TypeScript SDK templates.'

/**
 * Load immutable SDK template sources lazily and cache isolated compiled Handlebars packs.
 * @remarks Source reads use the supplied filesystem and source/version identity. Both bounded caches retain successes for one hour and immediately expire failures, so later calls can recover.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class TemplatePackService extends Context.Service<
  TemplatePackService,
  TemplatePackServiceShape
>()('@specemit/sdk-generator/TemplatePackService') {
  /**
   * Acquire this domain’s dependencies and allocate its Layer-owned state and caches.
   */
  static readonly make = Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    // Captured once: every template of this Layer comes from the same asset location.
    const locator = yield* AssetLocator
    // Raw immutable inputs are loaded lazily. No filesystem operation runs merely by importing the template pack.
    const sources = yield* Cache.makeWith(
      (_identity: string) =>
        observeOperation(
          'template.sources.read',
          Effect.forEach(
            Object.entries(typescriptTemplateSourceUrls),
            ([name, url]) =>
              locator
                .locate({
                  family: 'sdk',
                  path: `${name}.hbs`,
                  defaultLocation: () => fileURLToPath(url),
                })
                .pipe(
                  Effect.flatMap((filename) => fs.readFileString(filename)),
                  Effect.map((content) => [name, content] as const),
                ),
            { concurrency: 8 },
          ).pipe(
            Effect.map((entries) => Object.freeze(Object.fromEntries(entries))),
            Effect.mapError(
              (cause) =>
                new TemplateRegistrationError({
                  cause,
                  message: templateLoadMessage(cause),
                  reason: 'template-registration-failed',
                  stage: 'templates',
                }),
            ),
          ),
          'Debug',
          (inputs) => ({ files: Object.keys(inputs).length }),
        ),
      {
        capacity: 2,
        /**
         * Retain successful immutable inputs for one hour and expire failed entries immediately.
         * @param exit - Completion outcome inspected for success, failure or interruption.
         * @returns The computed result under the existing sdk generation contract.
         */
        timeToLive: (exit) => (Exit.isSuccess(exit) ? '1 hour' : 0),
      },
    )
    // Compilation captures an isolated Handlebars instance. Only successful immutable packs are shared within this Layer.
    const templates = yield* Cache.makeWith(
      (serviceNamePattern: string) =>
        Cache.get(sources, typescriptTemplateSourceIdentity).pipe(
          Effect.flatMap((sources) =>
            Effect.try({
              /**
               * Run the boundary operation so the owning Effect can translate its exception or rejection.
               * @returns The `Templates` result.
               */
              try: () =>
                freezeTemplates(
                  typescriptTemplatePack.register({
                    serviceNamePattern,
                    sources,
                  }),
                ),
              /**
               * Translate the external failure into the owning domain’s typed error while retaining its cause.
               * @param cause - Original failure value retained for typed recovery and diagnostics.
               * @returns The `TemplateRegistrationError` result.
               */
              catch: (cause) =>
                new TemplateRegistrationError({
                  cause,
                  message: 'Unable to register TypeScript SDK templates.',
                  reason: 'template-registration-failed',
                  stage: 'templates',
                }),
            }),
          ),
        ),
      {
        capacity: 32,

        /**
         * Retain successful immutable inputs for one hour and expire failed entries immediately.
         * @param exit - Completion outcome inspected for success, failure or interruption.
         * @returns The `0 | "1 hour"` result.
         */
        timeToLive: (exit) => (Exit.isSuccess(exit) ? '1 hour' : 0),
      },
    )
    return {
      /**
       * Retrieve or compile templates for the selected service-name pattern.
       * @param options - Service-name pattern captured by this isolated template pack.
       * @returns A lazy immutable pack or TemplateRegistrationError; concurrent calls for the same key share acquisition within this Layer.
       */
      register: Effect.fn(
        '@specemit/sdk-generator/TemplatePackService.register',
      )(
        function* (options) {
          return yield* withGeneratorSpan(
            generatorSpans.templates,
            Cache.get(templates, options.serviceNamePattern ?? ''),
          )
        },
        (program) =>
          observeOperation(
            '@specemit/sdk-generator/TemplatePackService.register',
            program,
          ),
      ),
    } satisfies TemplatePackServiceShape
  }).pipe(Effect.map(TemplatePackService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
