/**
 * Spec for adding a generated `package.json` to the user's: missing entries are
 * added at every depth, existing values stay and are listed when they differ,
 * and the file keeps its order, indentation and line endings.
 */
import { expect, it } from '@effect/vitest'
import * as Option from 'effect/Option'
import { mergePackageJson } from '../../src/services/package-json.merge'

/**
 * Merge two texts that must be JSON objects.
 * @param existing - The user's file.
 * @param generated - Generated object.
 * @returns The merge.
 */
const merged = (existing: string, generated: object) =>
  Option.getOrThrow(mergePackageJson(existing, JSON.stringify(generated)))

it('keeps the layout and puts a dependency in alphabetical place', () => {
  const existing =
    '{\r\n\t"name": "x",\r\n\t"dependencies": {\r\n\t\t"a": "1",\r\n\t\t"z": "1"\r\n\t}\r\n}\r\n'
  const merge = merged(existing, {
    name: 'x',
    dependencies: { a: '1', m: '2', z: '1' },
  })
  expect(merge.text).toBe(
    existing.replace('"a": "1",', '"a": "1",\r\n\t\t"m": "2",'),
  )
  expect(merge.addsDependency).toBe(true)
  expect(merge.differences).toEqual([])
})

it('lists values that differ, with their path, and changes none', () => {
  const existing = JSON.stringify({
    exports: { '.': { types: './src/index.ts' } },
    dependencies: { zod: '5.0.0' },
    files: ['src/', 'own/'],
  })
  const merge = merged(existing, {
    exports: { '.': { types: './src/index.d.ts' } },
    dependencies: { zod: '4.4.3' },
    files: ['src/'],
  })
  expect(merge.text).toBe(existing)
  expect(merge.addsDependency).toBe(false)
  expect(merge.differences.map(({ key }) => key)).toEqual([
    'exports["."].types',
    'dependencies.zod',
    'files',
  ])
})

it('adds a whole missing group and a missing script', () => {
  const merge = merged('{\n  "scripts": { "own": "x" }\n}\n', {
    scripts: { start: 'y' },
    devDependencies: { typescript: '5.5.3' },
  })
  expect(JSON.parse(merge.text)).toEqual({
    scripts: { own: 'x', start: 'y' },
    devDependencies: { typescript: '5.5.3' },
  })
  expect(merge.addsDependency).toBe(true)
})

it('a new script alone needs no install', () => {
  expect(merged('{}', { scripts: { start: 'y' } }).addsDependency).toBe(false)
})

it.each(['[]', '{', 'null', ''])('refuses %j', (text) => {
  expect(Option.isNone(mergePackageJson(text, '{}'))).toBe(true)
})
