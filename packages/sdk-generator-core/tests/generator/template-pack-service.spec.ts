import { typescriptTemplatePack } from '@specemit/sdk-generator-templates'
import * as Result from 'effect/Result'
import { describe, expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as FileSystem from 'effect/FileSystem'
import * as PlatformError from 'effect/PlatformError'
import * as Ref from 'effect/Ref'
import { TestClock } from 'effect/testing'

import { GeneratorPolicies } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPolicies'
import { TemplatePackService } from '@specemit/sdk-generator-core/generator/effect-core/TemplatePackService'

/**
 * Provide the live domain contract; compose this Layer once per owning invocation.
 */
const layer = TemplatePackService.layer.pipe(
  Layer.provide(Layer.merge(GeneratorPolicies.layer, BunFileSystem.layer)),
)

describe('TemplatePackService', () => {
  it.effect(
    'recovers failed source reads and refreshes expired immutable inputs through the provided filesystem',
    () =>
      Effect.gen(function* () {
        const reads = yield* Ref.make(0)
        const fs = FileSystem.makeNoop({
          /**
           * Fail one acquisition, then provide inert template text through the same filesystem contract.
           * @returns Lazy source text or the controlled first-read platform failure.
           */

          readFileString: () =>
            Ref.updateAndGet(reads, (count) => count + 1).pipe(
              Effect.flatMap((count) =>
                count === 1
                  ? Effect.fail(
                      PlatformError.systemError({
                        _tag: 'PermissionDenied',
                        module: 'FileSystem',
                        method: 'readFileString',
                        pathOrDescriptor: 'fixture.hbs',
                      }),
                    )
                  : Effect.succeed(''),
              ),
            ),
        })
        yield* Effect.gen(function* () {
          const service = yield* TemplatePackService
          const failed = yield* Effect.result(service.register({}))
          expect(Result.isFailure(failed) && failed.failure._tag).toBe(
            'TemplateRegistrationError',
          )
          const recovered = yield* service.register({})
          const loaded = yield* Ref.get(reads)
          expect(yield* service.register({})).toBe(recovered)
          expect(yield* Ref.get(reads)).toBe(loaded)
          yield* TestClock.adjust('1 hour')
          expect(yield* service.register({})).not.toBe(recovered)
          expect(yield* Ref.get(reads)).toBeGreaterThan(loaded)
        }).pipe(
          Effect.provide(
            TemplatePackService.layer.pipe(
              Layer.provide(Layer.succeed(FileSystem.FileSystem, fs)),
            ),
          ),
        )
      }),
  )

  it.effect('registers TypeScript SDK templates', () =>
    Effect.gen(function* () {
      const service = yield* TemplatePackService
      const templates = yield* service.register({
        serviceNamePattern: '{{name}}Service',
      })

      expect(templates).toHaveProperty('client')
      expect(templates).toHaveProperty('core')
      expect(Object.isFrozen(templates)).toBe(true)
      expect(Object.isFrozen(templates.core)).toBe(true)
    }).pipe(Effect.provide(layer)),
  )
  it.effect(
    'coalesces concurrent misses and expires failed registrations immediately',
    () => {
      const original = typescriptTemplatePack.register
      const register = vi
        .spyOn(typescriptTemplatePack, 'register')
        .mockImplementationOnce(() => {
          throw new Error('registration failed')
        })
        .mockImplementation(original)
      return Effect.gen(function* () {
        const service = yield* TemplatePackService
        const first = yield* Effect.result(
          service.register({ serviceNamePattern: '{{name}}Recovery' }),
        )
        expect(Result.isFailure(first) && first.failure._tag).toBe(
          'TemplateRegistrationError',
        )
        const [left, right] = yield* Effect.all(
          [
            service.register({ serviceNamePattern: '{{name}}Recovery' }),
            service.register({ serviceNamePattern: '{{name}}Recovery' }),
          ],
          { concurrency: 2 },
        )
        expect(left).toBe(right)
        expect(register).toHaveBeenCalledTimes(2)
      }).pipe(
        Effect.provide(layer),
        Effect.ensuring(Effect.sync(() => register.mockRestore())),
      )
    },
  )
})
