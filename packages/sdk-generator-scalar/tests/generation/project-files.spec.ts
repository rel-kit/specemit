/**
 * Spec for the reference without its project files (monorepo-layout, "Scalar is
 * not a package"). `package.json`, `tsconfig.json`, the server and the README are
 * left out of the result but still reach the verifier, and every other file has
 * the same bytes as in the default output.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { workflowFailure } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { canonicalizeSpecification } from '@specemit/sdk-generator-specification'
import {
  ScalarAssetsService,
  ScalarGenerationService,
  type ScalarOptions,
} from '../../src'

/** Smallest contract the generator accepts. */
const contract = JSON.stringify({
  openapi: '3.0.3',
  info: { title: 'Ping', version: '1.0.0' },
  paths: { '/ping': { get: { responses: { 204: { description: 'Done' } } } } },
})

/**
 * Generate the reference with a verifier that records its files.
 * @param options - Scalar options.
 * @param failure - Code the verifier fails with; it accepts every file when absent.
 * @returns A lazy Effect yielding the output files and the paths the verifier saw.
 */
const generate = (options?: ScalarOptions, failure?: string) =>
  Effect.gen(function* () {
    const verified: string[] = []
    const verifier = Layer.succeed(VerificationService, {
      /**
       * Record the files and give the spec's answer.
       * @param files - Files the generator wants checked.
       * @returns Success, or the failure the spec asked for.
       */
      verify: (files: readonly ArtifactFile[]) => {
        verified.push(...files.map(({ path }) => path))
        return failure
          ? Effect.fail(workflowFailure(failure, 'verify', 'Type error.'))
          : Effect.void
      },
    })
    const canonical = yield* canonicalizeSpecification({
      content: contract,
      filename: 'ping.json',
    })
    const { files } = yield* Effect.gen(function* () {
      const scalar = yield* ScalarGenerationService
      return yield* scalar.generate(canonical, options)
    }).pipe(
      Effect.provide(
        ScalarGenerationService.layer.pipe(
          Layer.provide(Layer.merge(ScalarAssetsService.layer, verifier)),
        ),
      ),
    )
    return { files: new Map(files.map((f) => [f.path, f.content])), verified }
  })

it.effect('leaves the project files out after the type check', () =>
  Effect.gen(function* () {
    const whole = yield* generate()
    const reference = yield* generate({ projectFiles: false })
    expect([...whole.files.keys()]).toEqual([
      'index.html',
      'viewer.js',
      'server.ts',
      'SCALAR-LICENSE.txt',
      'scalar.js',
      'openapi.json',
      'tsconfig.json',
      'package.json',
      'README.md',
      'compatibility-report.json',
      'manifest.json',
    ])
    expect([...reference.files.keys()]).toEqual([
      'index.html',
      'viewer.js',
      'SCALAR-LICENSE.txt',
      'scalar.js',
      'openapi.json',
      'compatibility-report.json',
      'manifest.json',
    ])
    expect(reference.verified).toEqual(whole.verified)
    for (const [path, content] of reference.files)
      if (path !== 'manifest.json')
        expect(content === whole.files.get(path), path).toBe(true)
  }),
)

it.effect('lists only the files it returns in its manifest', () =>
  Effect.gen(function* () {
    const { files } = yield* generate({ projectFiles: false })
    const manifest = files.get('manifest.json')
    expect(manifest).toContain('viewer.js')
    expect(manifest).not.toContain('package.json')
  }),
)

it.effect('still reports a type error of a file it leaves out', () =>
  Effect.gen(function* () {
    const error = yield* Effect.flip(
      generate({ projectFiles: false }, 'MCP_TYPECHECK_FAILED'),
    )
    expect(error).toMatchObject({ code: 'MCP_TYPECHECK_FAILED' })
  }),
)
