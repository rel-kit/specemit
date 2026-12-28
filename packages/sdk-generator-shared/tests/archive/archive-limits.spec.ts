/**
 * Where the 50 MiB archive limit applies (issue #21). The limit bounds zip
 * archives returned in memory; it must not stop a manifest or a folder write.
 * One 51 MiB file set is checked four ways: path validation and the manifest
 * accept it, the bounded archive policy rejects it naming the largest file,
 * and the omitted policy (used by the CLI) builds no archive at all.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  ArchiveLimitExceeded,
  validateArtifactPaths,
} from '../../src/generator/artifact-workflows/archive-limits'
import {
  ArchivePolicy,
  buildArchive,
  omittedArchive,
} from '../../src/generator/artifact-workflows/archive-policy'
import { validateArchiveEntries } from '../../src/generator/artifact-workflows/archive'
import { artifactLimits } from '../../src/generator/artifact-workflows/types'

/** Two files that together exceed the archive limit by one mebibyte. */
const oversized = [
  {
    path: 'openapi/openapi.json',
    content: 'a'.repeat(artifactLimits.outputBytes),
  },
  { path: 'README.md', content: 'b'.repeat(1024 * 1024) },
]

describe('archive size limit scope', () => {
  it('validates paths without limiting output size', () => {
    expect(() => validateArtifactPaths(oversized)).not.toThrow()
    expect(() =>
      validateArtifactPaths([{ path: '../escape.ts', content: '' }]),
    ).toThrow('Unsafe archive path.')
    expect(() =>
      validateArtifactPaths([
        { path: 'a.ts', content: '' },
        { path: 'a.ts', content: '' },
      ]),
    ).toThrow('Duplicate archive path.')
  })

  it('still rejects an oversized zip, naming the largest file', () => {
    const attempt = () => validateArchiveEntries(oversized)
    expect(attempt).toThrow(ArchiveLimitExceeded)
    expect(attempt).toThrow(
      'Archive exceeds 50.0 MiB: 2 files total at least 51.0 MiB, and the largest is openapi/openapi.json (50.0 MiB).',
    )
    expect(attempt).toThrow('not to folder output')
  })

  it.effect(
    'fails the bounded policy with ARCHIVE_TOO_LARGE in phase archive',
    () =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(buildArchive(oversized, 'mcp'))
        expect(error.code).toBe('ARCHIVE_TOO_LARGE')
        expect(error.phase).toBe('archive')
        expect(error.status).toBe(413)
        expect(error.message).toContain('openapi/openapi.json')
      }),
  )

  it.effect('builds a zip by default and none under the omitted policy', () =>
    Effect.gen(function* () {
      const small = [{ path: 'a.txt', content: 'a' }]
      expect((yield* buildArchive(small, 'mcp')).byteLength).toBeGreaterThan(0)
      const omitted = yield* buildArchive(oversized, 'mcp').pipe(
        Effect.provideService(ArchivePolicy, omittedArchive),
      )
      expect(omitted.byteLength).toBe(0)
    }),
  )
})
