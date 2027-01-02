/**
 * Spec for how `init` outside the monorepo setup writes the configuration: to
 * the file itself, so links, a read-only file and a folder that takes no new
 * files behave as they always did.
 */
import { expect, it } from '@effect/vitest'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import { runCommand, snapshot, tempDir, writeFiles } from '../support/harness'

/** Flags that answer every question. */
const argv = ['init', './a.yaml', '-t', 'sdk', '-o', 'out', '--yes', '--force']

it.effect('a link to a missing file creates that file', () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const cwd = yield* tempDir
    yield* fs.makeDirectory(`${cwd}/shared`)
    yield* fs.symlink(`${cwd}/shared/c.json`, `${cwd}/c.json`)
    const run = yield* runCommand([...argv, '--config', 'c.json'], { cwd })
    expect(run.code).toBe(0)
    expect(yield* snapshot(`${cwd}/shared`)).toHaveProperty(['c.json'])
  }).pipe(Effect.provide(NodeFileSystem.layer)),
)

it.effect.each([
  ['a read-only file fails', 0o755, 0o444, 1],
  ['a folder that takes no new files is fine', 0o555, 0o644, 0],
] as const)('%s', ([, folderMode, fileMode, code]) =>
  Effect.gen(function* () {
    // Root ignores permissions.
    if (process.getuid?.() === 0) return
    const fs = yield* FileSystem.FileSystem
    const cwd = yield* tempDir
    yield* writeFiles(cwd, { 'p/c.json': '{}' })
    yield* fs.chmod(`${cwd}/p/c.json`, fileMode)
    yield* fs.chmod(`${cwd}/p`, folderMode)
    const run = yield* runCommand([...argv, '--config', 'p/c.json'], { cwd })
    yield* fs.chmod(`${cwd}/p`, 0o755)
    expect(run.code).toBe(code)
    const text = yield* fs.readFileString(`${cwd}/p/c.json`)
    expect(text === '{}').toBe(code === 1)
  }).pipe(Effect.provide(NodeFileSystem.layer)),
)
