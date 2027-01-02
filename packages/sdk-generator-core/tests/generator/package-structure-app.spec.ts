/**
 * Spec for an app that uses the SDK package from source (monorepo-layout, "App
 * with stricter rules"). The app turns on compiler rules the SDK does not
 * follow, TypeScript 7 checks it against the package on disk, and only the
 * app's own mistakes may be reported.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { skipTypeCheck } from '../../src/generator/generate/skipTypeCheck'
import { strictAppErrors } from './package-structure-app-harness'

/** The spec generates an SDK and starts `tsc`, so the limit is explicit: 60 s per test. */
vi.setConfig({ testTimeout: 60_000 })

/** An app file with one correct call. */
const correct = `import { SdkClient } from '@acme/petstore'
export const pet = new SdkClient().pet.getPetById({ petId: 1 })
`

it.effect('reports nothing from the SDK in a strict app', () =>
  Effect.gen(function* () {
    expect(yield* strictAppErrors(correct, skipTypeCheck)).toEqual([])
  }),
)

it.effect('reports SDK files when they are left as generated', () =>
  Effect.gen(function* () {
    const errors = yield* strictAppErrors(correct, (file) => file.content)
    expect(errors.some((line) => line.includes('/src/'))).toBe(true)
  }),
)

it.effect('still reports a wrong argument in the app', () =>
  Effect.gen(function* () {
    const wrong = correct.replace('petId: 1', "petId: 'one'")
    const errors = yield* strictAppErrors(wrong, skipTypeCheck)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/^app\.ts.*TS2322/)
  }),
)

it('adds the comment once and only to TypeScript', () => {
  const file = { path: 'src/index.ts', content: 'export {}\n' }
  const checked = skipTypeCheck(file)
  expect(checked).toBe('// @ts-nocheck\nexport {}\n')
  expect(skipTypeCheck({ ...file, content: checked })).toBe(checked)
  expect(skipTypeCheck({ path: 'README.md', content: '# A\n' })).toBe('# A\n')
  expect(skipTypeCheck({ path: 'src/a.js', content: 'a\n' })).toBe('a\n')
})
