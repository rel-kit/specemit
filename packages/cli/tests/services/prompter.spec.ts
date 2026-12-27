/**
 * Spec for `Prompter` and flag → config → prompt resolution: a scripted answer
 * is used when nothing else supplies the input, a supplied answer is never
 * asked for, a cancelled prompt exits 130 and writes nothing, and the disabled
 * prompter fails with exit 2 naming the flag and configuration key.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { Prompter } from '../../src/services/prompter.service'
import { fixture, runCommand, snapshot, tempDir } from '../support/harness'

it.effect(
  'an answered prompt supplies the missing input and output folder',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['convert'], {
        cwd,
        answers: { input: fixture('petstore-v3.json'), out: 'answered' },
      })
      expect(run.code).toBe(0)
      expect(Object.keys(yield* snapshot(`${cwd}/answered`))).toContain(
        'specemit.manifest.json',
      )
    }),
)

it.effect('does not ask for an answer a flag supplied', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    // No scripted "input" or "out": asking for either would fail the run.
    const run = yield* runCommand(
      ['convert', fixture('petstore-v3.json'), '-o', 'out'],
      { cwd, answers: {} },
    )
    expect(run.code).toBe(0)
  }),
)

it.effect('a cancelled prompt exits 130 and writes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['convert'], {
      cwd,
      answers: { input: Prompter.cancel },
    })
    expect(run.code).toBe(130)
    expect(yield* snapshot(cwd)).toEqual({})
  }),
)

it.effect(
  'the disabled prompter names the argument and the config key (exit 2)',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['inspect'], { cwd })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('the <spec> argument')
      expect(run.stderr).toContain('"input"')
    }),
)

it.effect('without prompts the output folder defaults to ./specemit', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['convert', fixture('petstore-v3.json')], {
      cwd,
    })
    expect(run.code).toBe(0)
    expect(Object.keys(yield* snapshot(`${cwd}/specemit`))).toContain(
      'specemit.manifest.json',
    )
  }),
)
