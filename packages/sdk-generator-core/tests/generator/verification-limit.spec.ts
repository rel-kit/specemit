/**
 * Spec for the limits of the `--verify` type-check (issue #26): the time
 * limit grows with the output size up to a ceiling, `SPECEMIT_VERIFY_TIMEOUT`
 * and `SPECEMIT_VERIFY_MEMORY` replace the defaults and reject invalid values
 * with a typed failure, and the failures of a stopped compiler say that
 * verification did not complete rather than reading like a type error.
 */
import { describe, expect, it } from '@effect/vitest'
import * as ConfigProvider from 'effect/ConfigProvider'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import {
  compilerMemoryArguments,
  compilerRanOutOfMemory,
  readVerificationSettings,
  verificationLimit,
  verificationOutOfMemory,
  verificationTimedOut,
} from '../../src/generator/artifact-workflows/verification-limit'

/** Settings with nothing configured. */
const defaults = { timeout: undefined, memoryMegabytes: undefined }

/**
 * Files of a given total size.
 * @param megabytes - Total size of the content.
 * @param count - Number of files; defaults to 1.
 * @returns Files whose contents add up to that size.
 */
const filesOf = (megabytes: number, count = 1) =>
  Array.from({ length: count }, (_, index) => ({
    path: `src/file${index}.ts`,
    content: 'x'.repeat((megabytes * 1024 * 1024) / count),
  }))

/**
 * Read the settings from a substituted environment.
 * @param environment - Variables visible to `Config`.
 * @returns A lazy read; fails with `ArtifactWorkflowError` for an invalid value.
 */
const settingsFrom = (environment: Readonly<Record<string, string>>) =>
  readVerificationSettings.pipe(
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      ConfigProvider.fromUnknown(environment),
    ),
  )

describe('verification time limit', () => {
  it('is 30 seconds for a small project and grows by 4 seconds per megabyte', () => {
    const small = verificationLimit(filesOf(0), defaults)
    expect(Duration.toSeconds(small.duration)).toBe(30)
    expect(small.source).toBe('scaled')
    const large = verificationLimit(filesOf(74, 2), defaults)
    expect(Duration.toSeconds(large.duration)).toBe(30 + 74 * 4)
    expect(large).toMatchObject({ files: 2, bytes: 74 * 1024 * 1024 })
  })

  it('stops growing at 15 minutes', () => {
    const limit = verificationLimit(filesOf(400), defaults)
    expect(Duration.toMinutes(limit.duration)).toBe(15)
  })

  it.effect(
    'is replaced by SPECEMIT_VERIFY_TIMEOUT, beyond the ceiling too',
    () =>
      Effect.gen(function* () {
        const settings = yield* settingsFrom({
          SPECEMIT_VERIFY_TIMEOUT: '20 minutes',
          SPECEMIT_VERIFY_MEMORY: '8192',
        })
        const limit = verificationLimit(filesOf(1), settings)
        expect(Duration.toMinutes(limit.duration)).toBe(20)
        expect(limit.source).toBe('configured')
        expect(compilerMemoryArguments(settings)).toEqual([
          '--max-old-space-size=8192',
        ])
        expect(compilerMemoryArguments(yield* settingsFrom({}))).toEqual([])
      }),
  )

  it.effect.each([
    { SPECEMIT_VERIFY_TIMEOUT: 'soon' },
    { SPECEMIT_VERIFY_MEMORY: '0' },
    { SPECEMIT_VERIFY_MEMORY: 'plenty' },
  ])(
    'rejects %o with a typed failure that names both variables',
    (environment) =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(settingsFrom(environment))
        expect(error._tag).toBe('ArtifactWorkflowError')
        expect(error.code).toBe('MCP_TYPECHECK_SETTING_INVALID')
        expect(error.message).toContain('SPECEMIT_VERIFY_TIMEOUT')
        expect(error.message).toContain('SPECEMIT_VERIFY_MEMORY')
      }),
  )
})

describe('incomplete verification failures', () => {
  it('a timeout names the limit, the output size and how to raise it', () => {
    const error = verificationTimedOut(
      verificationLimit(filesOf(2, 4), defaults),
    )
    expect(error.code).toBe('MCP_TYPECHECK_TIMEOUT')
    expect(error.phase).toBe('verify')
    expect(error.message).toContain('Verification did not complete')
    expect(error.message).toContain('4 files, 2.0 MB')
    expect(error.message).toContain('not a type error')
    expect(error.message).toContain('SPECEMIT_VERIFY_TIMEOUT')
  })

  it('an exhausted compiler heap is recognized and explained', () => {
    const output =
      'FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory'
    expect(compilerRanOutOfMemory(output)).toBe(true)
    expect(
      compilerRanOutOfMemory("src/a.ts(1,1): error TS2322: Type 'string'"),
    ).toBe(false)
    const error = verificationOutOfMemory(
      verificationLimit(filesOf(1), defaults),
    )
    expect(error.code).toBe('MCP_TYPECHECK_OUT_OF_MEMORY')
    expect(error.message).toContain('SPECEMIT_VERIFY_MEMORY')
    expect(error.message).toContain('not a type error')
  })
})
