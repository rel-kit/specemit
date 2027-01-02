/**
 * Spec for `replaceFile`: a write that fails leaves the old file complete and
 * no temporary file, and a success keeps a link and the file's permissions.
 */
import { expect, it } from '@effect/vitest'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as NodePath from '@effect/platform-node/NodePath'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import * as PlatformError from 'effect/PlatformError'
import { replaceFile } from '../../src/services/replace-file'
import { snapshot, tempDir, writeFiles } from '../support/files'

/** Real file system and paths. */
const platform = Layer.merge(NodeFileSystem.layer, NodePath.layer)

/** What a full disk reports. */
const diskFull = PlatformError.systemError({
  _tag: 'Unknown',
  module: 'FileSystem',
  method: 'writeFileString',
  description: 'no space left on device',
})

it.effect('a failed write keeps the old file', () =>
  Effect.gen(function* () {
    const root = yield* tempDir
    yield* writeFiles(root, { 'config.ts': 'old' })
    const path = yield* Path.Path
    const real = yield* FileSystem.FileSystem
    const fs = {
      ...real,
      writeFileString: (file: string) =>
        Effect.andThen(real.writeFileString(file, 'ne'), Effect.fail(diskFull)),
    }
    const error = yield* Effect.flip(
      replaceFile({ fs, path }, `${root}/config.ts`, 'new'),
    )
    expect(error.message).toContain('no space left')
    expect(yield* snapshot(root)).toEqual({ 'config.ts': 'old' })
  }).pipe(Effect.provide(platform)),
)

it.effect('a success keeps the link and the permissions', () =>
  Effect.gen(function* () {
    const root = yield* tempDir
    yield* writeFiles(root, { 'real.ts': 'old' })
    const path = yield* Path.Path
    const fs = yield* FileSystem.FileSystem
    yield* fs.chmod(`${root}/real.ts`, 0o600)
    yield* fs.symlink(`${root}/real.ts`, `${root}/link.ts`)
    yield* replaceFile({ fs, path }, `${root}/link.ts`, 'new')
    expect(yield* snapshot(root)).toEqual({
      'link.ts': 'new',
      'real.ts': 'new',
    })
    expect((yield* fs.stat(`${root}/real.ts`)).mode & 0o777).toBe(0o600)
  }).pipe(Effect.provide(platform)),
)

it.effect('a link to a file that does not exist yet creates that file', () =>
  Effect.gen(function* () {
    const root = yield* tempDir
    yield* writeFiles(root, { 'shared/other.ts': '' })
    const path = yield* Path.Path
    const fs = yield* FileSystem.FileSystem
    yield* fs.symlink('shared/real.ts', `${root}/link.ts`)
    yield* replaceFile({ fs, path }, `${root}/link.ts`, 'new')
    expect(yield* fs.readLink(`${root}/link.ts`)).toBe('shared/real.ts')
    expect(yield* fs.readFileString(`${root}/shared/real.ts`)).toBe('new')
  }).pipe(Effect.provide(platform)),
)
