/**
 * Tests the command-line parser of `bun run test:real-world`: the defaults,
 * every flag, and the rejections (an unknown flag, a missing value, a bad
 * group, timeout or regular expression) that must stop a run before it
 * starts. Pure; nothing is read or written.
 */
import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import {
  defaultFlags,
  parseFlags,
} from '../../scripts/validate-real-world/flags'

/**
 * Parse arguments that must be accepted.
 * @param argv - The arguments.
 * @returns The decoded flags.
 */
const parse = (...argv: ReadonlyArray<string>) =>
  Effect.runPromise(parseFlags(argv))

/**
 * Parse arguments that must be rejected.
 * @param argv - The arguments.
 * @returns The `FlagsInvalid` failure.
 */
const reject = (...argv: ReadonlyArray<string>) =>
  Effect.runPromise(parseFlags(argv).pipe(Effect.flip))

describe('flag parsing', () => {
  test('defaults: everything, with smoke calls, 600 s per step', async () => {
    expect(await parse()).toEqual(defaultFlags)
    expect(defaultFlags.timeoutSeconds).toBe(600)
    expect(defaultFlags.out).toBe('auto-generated/real-world')
    expect(defaultFlags.smoke).toBe(true)
  })

  test('reads every flag', async () => {
    const flags = await parse(
      '--only', '^pet', '--group', 'world', '--skip-heavy', '--no-smoke',
      '--offline', '--out', '/tmp/rw', '--timeout', '90', '--json',
    ) // prettier-ignore
    expect(flags).toEqual({
      only: '^pet',
      group: 'world',
      skipHeavy: true,
      smoke: false,
      offline: true,
      out: '/tmp/rw',
      timeoutSeconds: 90,
      json: true,
      help: false,
    })
  })

  test('rejects an unknown flag and a missing value', async () => {
    const unknownFlag = await reject('--fast')
    expect(unknownFlag._tag).toBe('RealWorld.FlagsInvalid')
    expect(unknownFlag.message).toContain('--fast: unknown flag')
    expect((await reject('--out')).detail).toBe('needs a value')
  })

  test('rejects bad values', async () => {
    expect((await reject('--group', 'mars')).flag).toBe('--group')
    expect((await reject('--timeout', '0')).flag).toBe('--timeout')
    expect((await reject('--timeout', '1.5')).flag).toBe('--timeout')
    expect((await reject('--only', '(')).flag).toBe('--only')
  })
})
