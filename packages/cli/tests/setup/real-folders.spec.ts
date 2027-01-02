/**
 * Spec for folders that are not what their path says: a link out of the
 * monorepo, a link to the other package's folder, and another spelling of a
 * folder. None of them may put one package over another or write elsewhere.
 */
import { expect, it, vi } from '@effect/vitest'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import { snapshot, tempDir } from '../support/harness'
import { readJson } from '../support/monorepo'
import { init, plainMonorepo } from '../support/setup'

vi.setConfig({ testTimeout: 120_000 })

/** Flags that write the configuration as JSON, for assertions. */
const json = ['--config', 'specemit.config.json']

/**
 * Link a path to a folder.
 * @param target - Absolute folder.
 * @param link - Absolute path of the link.
 * @returns A lazy link.
 */
const symlink = (target: string, link: string) =>
  FileSystem.FileSystem.use((fs) => fs.symlink(target, link)).pipe(
    Effect.provide(NodeFileSystem.layer),
  )

it.effect('a link out of the monorepo is refused', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const elsewhere = yield* tempDir
    yield* symlink(elsewhere, `${cwd}/packages/link`)
    const folder = './packages/link/sdk'
    const flag = yield* init(cwd, {}, ['-o', folder])
    expect(flag.code).toBe(2)
    expect(flag.stderr).toContain('is not a folder below the monorepo root')
    const run = yield* init(cwd, { out: [folder, './packages/pets'] }, json)
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('is not a folder below the monorepo root')
    expect(yield* snapshot(elsewhere)).toEqual({})
  }),
)

it.effect.each([
  ['another spelling', './packages/Petstore'],
  ['a link', './packages/alias'],
] as const)('%s of the SDK folder is refused for MCP', ([kind, folder]) =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({ 'packages/petstore/notes.txt': 'mine' })
    if (kind === 'a link')
      yield* symlink(`${cwd}/packages/petstore`, `${cwd}/packages/alias`)
    const run = yield* init(
      cwd,
      { targets: [['sdk', 'mcp']], 'mcp.out': [folder, './packages/tools'] },
      json,
    )
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('overlaps the SDK package')
    const sdk = yield* readJson(cwd, 'packages/petstore/package.json')
    expect(sdk.name).toBe('@acme/petstore')
    const config = yield* readJson(cwd, 'specemit.config.json')
    expect(config.mcp.out).toBe('./packages/tools')
  }),
)

it.effect('two spellings of a folder that does not exist are refused', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const run = yield* init(cwd, {
      targets: [['sdk', 'mcp']],
      'mcp.out': ['./packages/PetStore', './packages/tools'],
    })
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('overlaps the SDK package')
  }),
)

it.effect('a folder is saved with the spelling it has on disk', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const sameFolder = yield* FileSystem.FileSystem.use((fs) =>
      fs.exists(`${cwd}/Packages`),
    ).pipe(Effect.provide(NodeFileSystem.layer))
    const root = yield* readJson(cwd, 'package.json')
    const run = yield* init(cwd, { out: ['./Packages/pets'] }, json)
    expect(run.code).toBe(0)
    const config = yield* readJson(cwd, 'specemit.config.json')
    // A case-sensitive system has no such folder yet, so the typed one is new.
    expect(config.out).toBe(sameFolder ? './packages/pets' : './Packages/pets')
    if (sameFolder) expect(yield* readJson(cwd, 'package.json')).toEqual(root)
  }),
)

it.effect('the spelling the workspace declares is kept', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    yield* FileSystem.FileSystem.use((fs) =>
      fs.rename(`${cwd}/packages`, `${cwd}/Packages`),
    ).pipe(Effect.provide(NodeFileSystem.layer))
    const root = yield* readJson(cwd, 'package.json')
    for (const _run of ['first', 'second']) {
      const run = yield* init(cwd, { out: ['./packages/pets'] }, json)
      expect(run.code).toBe(0)
      expect(run.stderr).not.toContain('already used')
    }
    const config = yield* readJson(cwd, 'specemit.config.json')
    expect(config.out).toBe('./packages/pets')
    expect(yield* readJson(cwd, 'package.json')).toEqual(root)
  }),
)
