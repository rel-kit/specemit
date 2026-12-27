/**
 * Spec for `init` and `.gitignore`: when the project has a `.gitignore`,
 * `init` appends `.specemit/` (the preview's working folder) once; a file that
 * already ignores it is left as is, and a project without one gets none.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { runCommand, snapshot, tempDir, writeFiles } from '../support/harness'

const init = ['init', './openapi.yaml', '-t', 'docs', '-o', 'out']

it.effect('appends .specemit/ to an existing .gitignore once', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, { '.gitignore': 'node_modules' })
    const first = yield* runCommand(init, { cwd })
    expect(first.code).toBe(0)
    expect(first.stdout).toContain('Added .specemit/ to .gitignore')
    expect((yield* snapshot(cwd))['.gitignore']).toBe(
      'node_modules\n# specemit preview\n.specemit/\n',
    )
    expect((yield* runCommand([...init, '--force'], { cwd })).code).toBe(0)
    expect((yield* snapshot(cwd))['.gitignore']).toBe(
      'node_modules\n# specemit preview\n.specemit/\n',
    )
  }),
)

it.effect(
  'leaves a project without .gitignore, or one that already ignores .specemit, alone',
  () =>
    Effect.gen(function* () {
      const bare = yield* tempDir
      expect((yield* runCommand(init, { cwd: bare })).code).toBe(0)
      expect(Object.keys(yield* snapshot(bare))).toEqual(['specemit.config.ts'])
      const ignored = yield* tempDir
      yield* writeFiles(ignored, { '.gitignore': '/.specemit\n' })
      expect((yield* runCommand(init, { cwd: ignored })).code).toBe(0)
      expect((yield* snapshot(ignored))['.gitignore']).toBe('/.specemit\n')
    }),
)

it.effect('--dry-run leaves .gitignore alone', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, { '.gitignore': 'dist/\n' })
    expect((yield* runCommand([...init, '--dry-run'], { cwd })).code).toBe(0)
    expect(yield* snapshot(cwd)).toEqual({ '.gitignore': 'dist/\n' })
  }),
)
