/**
 * Behavioural spec for `AssetLocator`: the default reference and
 * `AssetLocator.layer` apply the owner's lookup, `fromRoot` resolves beneath a
 * supplied root and checks existence through the provided `FileSystem`, and
 * every missing asset fails with `ArtifactWorkflowError` (`ASSET_MISSING`)
 * naming the asset. The file system is an in-memory no-op Layer, so the spec
 * performs no disk I/O.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import {
  AssetLocator,
  type AssetReference,
} from '../../src/asset-locator.service'

/** A template whose owner lookup succeeds. */
const template: AssetReference = {
  family: 'mcp',
  path: 'http.ts.hbs',
  defaultLocation: () => '/installed/templates/mcp/http.ts.hbs',
}

/** An asset whose owner lookup throws, like an unresolvable dependency. */
const unresolved: AssetReference = {
  family: 'scalar',
  path: 'api-reference/standalone.js',
  defaultLocation: () => {
    throw new Error('Cannot find module @scalar/api-reference')
  },
}

/** Only this file exists in the in-memory file system. */
const present = '/assets/mcp/http.ts.hbs'

/**
 * A root locator over an in-memory file system holding only `present`.
 * @param root - Asset root handed to `AssetLocator.fromRoot`.
 * @returns A Layer overriding the locator with its platform dependencies supplied.
 */
const rootLayer = (root: string) =>
  AssetLocator.fromRoot(root).pipe(
    Layer.provide(
      Layer.merge(
        FileSystem.layerNoop({
          exists: (filename) => Effect.succeed(filename === present),
        }),
        Path.layer,
      ),
    ),
  )

/**
 * Resolve an asset through whichever locator the context holds.
 * @param asset - The asset to resolve.
 * @returns A lazy absolute path or the locator's typed failure.
 */
const locate = (asset: AssetReference) =>
  Effect.gen(function* () {
    const locator = yield* AssetLocator
    return yield* locator.locate(asset)
  })

describe('AssetLocator', () => {
  it.effect('defaults to the owner lookup when nothing is provided', () =>
    Effect.gen(function* () {
      expect(yield* locate(template)).toBe(
        '/installed/templates/mcp/http.ts.hbs',
      )
    }),
  )

  it.effect('AssetLocator.layer keeps the owner lookup', () =>
    Effect.gen(function* () {
      expect(yield* locate(template)).toBe(
        '/installed/templates/mcp/http.ts.hbs',
      )
    }).pipe(Effect.provide(AssetLocator.layer)),
  )

  it.effect('reports an unresolvable default lookup as ASSET_MISSING', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(locate(unresolved))
      expect(error._tag).toBe('ArtifactWorkflowError')
      expect(error.code).toBe('ASSET_MISSING')
      expect(error.message).toContain('scalar/api-reference/standalone.js')
    }),
  )

  it.effect('fromRoot finds an asset beneath the supplied root', () =>
    Effect.gen(function* () {
      expect(yield* locate(template)).toBe(present)
    }).pipe(Effect.provide(rootLayer('/assets'))),
  )

  it.effect('fromRoot fails with ASSET_MISSING naming the asset and root', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        locate({ ...template, path: 'transport.ts.hbs' }),
      )
      expect(error._tag).toBe('ArtifactWorkflowError')
      expect(error.code).toBe('ASSET_MISSING')
      expect(error.status).toBe(500)
      expect(error.message).toContain('"mcp/transport.ts.hbs"')
      expect(error.message).toContain('/assets')
    }).pipe(Effect.provide(rootLayer('/assets'))),
  )

  it.effect('fromRoot never evaluates the owner lookup', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(locate(unresolved))
      expect(error.code).toBe('ASSET_MISSING')
      expect(error.message).toContain('from asset root /assets')
    }).pipe(Effect.provide(rootLayer('/assets'))),
  )
})
