/**
 * Spec for who owns the files of a package in the monorepo layout: the user's
 * files and `node_modules` are never touched or listed, a file in the way stops
 * the run unless `--force`, a foreign `package.json` always does, and nothing
 * is written in either package when one of them is blocked.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { rmSync } from 'node:fs'
import { readText, snapshot, writeFiles } from '../support/harness'
import {
  configure,
  generated,
  layoutConfig,
  mcpFolder,
  monorepo,
  readJson,
  sdkFolder,
  specemit,
} from '../support/monorepo'

vi.setConfig({ testTimeout: 120_000 })

/** Contents of a file the user wrote. */
const own = '// mine\n'

it.effect('user files and node_modules stay and are not listed', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    const files = {
      [`${sdkFolder}/node_modules/zod/index.js`]: own,
      [`${sdkFolder}/src/custom.test.ts`]: own,
    }
    yield* writeFiles(cwd, files)
    const result = yield* generated(cwd, 'sdk')
    expect(result.written).toBe(false)
    for (const file of Object.keys(files))
      expect(yield* readText(`${cwd}/${file}`)).toBe(own)
    const manifest = yield* readText(
      `${cwd}/${sdkFolder}/specemit.manifest.json`,
    )
    expect(manifest).not.toContain('custom.test.ts')
    expect(manifest).not.toContain('node_modules')
  }),
)

it.effect.each([[], ['--force']])(
  'an existing package.json blocks both packages (%s)',
  (flags) =>
    Effect.gen(function* () {
      const cwd = yield* monorepo({
        files: { [`${mcpFolder}/package.json`]: { name: 'other' } },
      })
      const before = yield* snapshot(cwd)
      const run = yield* specemit(cwd, [
        'generate',
        '-t',
        'sdk',
        '-t',
        'mcp',
        ...flags,
      ])
      expect(run.code).toBe(2)
      expect(run.stderr).toContain(`${mcpFolder}/package.json`)
      expect(run.stderr).not.toContain('pass --force')
      expect(yield* snapshot(cwd)).toEqual(before)
    }),
)

it.effect('another file in the way stops the run unless --force', () =>
  Effect.gen(function* () {
    const readme = `${sdkFolder}/README.md`
    const cwd = yield* monorepo({ files: { [readme]: own } })
    const args = ['generate', '-t', 'sdk']
    const blocked = yield* specemit(cwd, args)
    expect(blocked.code).toBe(2)
    expect(blocked.stderr).toContain(readme)
    expect(blocked.stderr).toContain('--force')
    expect(yield* readText(`${cwd}/${readme}`)).toBe(own)
    expect((yield* specemit(cwd, [...args, '--force'])).code).toBe(0)
    expect(yield* readText(`${cwd}/${readme}`)).toContain('@acme/petstore')
  }),
)

it.effect(
  'an edited or deleted file is restored, and --dry-run only says so',
  () =>
    Effect.gen(function* () {
      const cwd = yield* monorepo()
      yield* generated(cwd, 'sdk')
      const pristine = yield* snapshot(cwd)
      yield* writeFiles(cwd, { [`${sdkFolder}/src/client.ts`]: own })
      rmSync(`${cwd}/${sdkFolder}/src/index.ts`)
      const damaged = yield* snapshot(cwd)
      const dry = yield* specemit(cwd, ['generate', '-t', 'sdk', '--dry-run'])
      expect(dry.stdout).toContain(`  ~ ${sdkFolder}/src/client.ts\n`)
      expect(yield* snapshot(cwd)).toEqual(damaged)
      yield* generated(cwd, 'sdk')
      expect(yield* snapshot(cwd)).toEqual(pristine)
    }),
)

it.effect('files the new output no longer has are deleted', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'openapi')
    yield* writeFiles(cwd, { [`${sdkFolder}/references/openapi/own.md`]: own })
    const run = yield* specemit(
      cwd,
      ['convert', '--format', 'json', '--json'],
      {
        json: true,
      },
    )
    expect(JSON.parse(run.stdout).result.targets[0].deleted).toEqual([
      'references/openapi/openapi.yaml',
    ])
    expect(
      Object.keys(yield* snapshot(`${cwd}/${sdkFolder}/references`)),
    ).toEqual(['openapi/openapi.json', 'openapi/own.md'])
  }),
)

it.effect('a folder written in the other layout stops the run', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'openapi')
    const manifest = yield* readJson(cwd, `${sdkFolder}/specemit.manifest.json`)
    expect(manifest.layout).toBe('monorepo')
    const flags = yield* configure(cwd, {
      input: layoutConfig.input ?? '',
      out: sdkFolder,
    })
    const before = yield* snapshot(cwd)
    const run = yield* specemit(cwd, ['convert', ...flags])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('written with layout: "monorepo"')
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)
