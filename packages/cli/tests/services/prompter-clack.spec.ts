/**
 * Spec for the Clack prompter's multiple-choice question with Clack itself
 * mocked: a question that allows no choice lets Clack accept an empty answer,
 * and every other question keeps asking for at least one. The mock behaves
 * like Clack: with `required` it does not resolve an empty selection.
 */
import { beforeEach, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { vi } from 'vitest'
import { clackPrompter } from '../../src/services/prompter.clack'

/** Stands in for `clack.multiselect`, answering with nothing selected. */
const multiselect = vi.hoisted(() =>
  vi.fn(({ required }: { readonly required: boolean }) =>
    required
      ? Promise.reject(new Error('Please select at least one option.'))
      : Promise.resolve([]),
  ),
)

vi.mock('@clack/prompts', () => ({ multiselect, isCancel: () => false }))

/** The question both specs ask. */
const apps = {
  id: 'apps',
  label: 'apps',
  flag: '--apps',
  message: 'Which apps use the SDK?',
  options: [{ value: 'docs', label: 'docs' }],
} as const

beforeEach(() => {
  multiselect.mockClear()
})

it.effect('accepts no choice when the question allows it', () =>
  Effect.gen(function* () {
    const answer = yield* clackPrompter.multiselect({
      ...apps,
      allowEmpty: true,
    })
    expect(answer).toEqual([])
    expect(multiselect).toHaveBeenCalledWith(
      expect.objectContaining({ required: false }),
    )
  }),
)

it.effect('still asks for a choice by default', () =>
  Effect.gen(function* () {
    const error = yield* clackPrompter.multiselect(apps).pipe(Effect.flip)
    expect(error._tag).toBe('Cli.PromptFailed')
    expect(multiselect).toHaveBeenCalledWith(
      expect.objectContaining({ required: true }),
    )
  }),
)
