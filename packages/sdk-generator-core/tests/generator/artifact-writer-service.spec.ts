import { describe, expect, it, vi } from 'vitest'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import * as PlatformError from 'effect/PlatformError'

import { createTestConfig } from '../../../sdk-generator/src/generator/generate/__tests__/mocks'
import type { GeneratedArtifactManifest } from '@specemit/sdk-generator-core/generator/generate/artifacts'
import { ArtifactWriterService } from '@specemit/sdk-generator-core/generator/effect-core/ArtifactWriterService'

/**
 * Manifest used by regression verification.
 */
const manifest: GeneratedArtifactManifest = {
  artifacts: [
    {
      content: 'export const ok = true;\n',
      kind: 'source',
      language: 'typescript',
      name: 'index.ts',
      path: 'index.ts',
      publishable: true,
    },
    {
      content: '# Docs\n',
      kind: 'documentation',
      language: 'markdown',
      name: 'overview.md',
      path: 'docs/overview.md',
      publishable: false,
    },
  ],
  fileTree: [],
  issues: [],
}

/**
 * Config for regression verification.
 * @param dryRun - Whether to plan results without writing or post-processing output.
 * @returns The computed result under the existing regression verification contract.
 */
const config = (dryRun = false) =>
  createTestConfig({
    client: { name: 'fetch' },
    configFile: '',
    debug: false,
    dryRun,
    exportCore: true,
    input: '',
    output: {
      path: '/out',
    },
    plugins: [],
    schemas: {},
    services: {},
    types: {},
    useOptions: false,
  })

/**
 * Fake path used by regression verification.
 */
const fakePath = {
  /**
   * Dirname for regression verification.
   * @param value - Value examined or transformed by the declared operation.
   * @returns The `string` result.
   */
  dirname: (value: string) => value.split('/').slice(0, -1).join('/') || '/',
  /**
   * Resolve for regression verification.
   * @param segments - Ordered path or source segments used to construct the result.
   * @returns The `string` result.
   */
  resolve: (...segments: readonly string[]) =>
    segments.join('/').replace(/\/+/g, '/'),
} as Path.Path

/**
 * Run writer for regression verification.
 * @param fs - Injected filesystem capability used for owned resource access.
 * @param dryRun - Whether to plan results without writing or post-processing output.
 * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
 */
const runWriter = (
  fs: Pick<
    FileSystem.FileSystem,
    'makeDirectory' | 'remove' | 'writeFileString'
  >,
  dryRun = false,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const writer = yield* ArtifactWriterService
      yield* writer.write(config(dryRun), manifest)
    }).pipe(
      Effect.provide(ArtifactWriterService.layer),
      Effect.provide(
        Layer.mergeAll(
          Layer.succeed(FileSystem.FileSystem, fs as FileSystem.FileSystem),
          Layer.succeed(Path.Path, fakePath),
        ),
      ),
    ),
  )

describe('ArtifactWriterService', () => {
  it('cleans output, creates directories, and writes planned artifacts', async () => {
    const fs = {
      makeDirectory: vi.fn(() => Effect.void),
      remove: vi.fn(() => Effect.void),
      writeFileString: vi.fn(() => Effect.void),
    }

    await runWriter(fs)

    expect(fs.remove).toHaveBeenCalledWith('/out', {
      force: true,
      recursive: true,
    })
    expect(fs.makeDirectory).toHaveBeenCalledWith('/out/docs', {
      recursive: true,
    })
    expect(fs.writeFileString).toHaveBeenCalledWith(
      '/out/docs/overview.md',
      '# Docs\n',
    )
  })

  it('does not touch filesystem during dry-run', async () => {
    const fs = {
      makeDirectory: vi.fn(() => Effect.void),
      remove: vi.fn(() => Effect.void),
      writeFileString: vi.fn(() => Effect.void),
    }

    await runWriter(fs, true)

    expect(fs.remove).not.toHaveBeenCalled()
    expect(fs.makeDirectory).not.toHaveBeenCalled()
    expect(fs.writeFileString).not.toHaveBeenCalled()
  })

  it('reports write failures through ArtifactWriteError', async () => {
    const fs = {
      makeDirectory: vi.fn(() =>
        Effect.fail(
          PlatformError.systemError({
            _tag: 'PermissionDenied',
            module: 'FileSystem',
            method: 'makeDirectory',
            pathOrDescriptor: '/out',
          }),
        ),
      ),
      remove: vi.fn(() => Effect.void),
      writeFileString: vi.fn(() => Effect.void),
    }

    await expect(runWriter(fs)).rejects.toMatchObject({
      _tag: 'ArtifactWriteError',
      outputPath: '/out',
    })
  })
})
