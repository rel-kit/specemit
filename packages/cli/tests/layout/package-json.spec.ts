/**
 * Spec for the user's `package.json` in a generated package: edits stay and
 * are reported when the generated code needs another value, missing entries
 * come back with a request to install, the manifest records the file as
 * written, and a run that renames a package stops and names every file.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createHash } from 'node:crypto'
import type { JsonRecord } from '../../src/json.types'
import { readText, snapshot, writeFiles } from '../support/harness'
import {
  configure,
  generated,
  generatedWith,
  layoutConfig,
  mcpFolder,
  monorepo,
  readJson,
  sdkFolder,
  specemit,
} from '../support/monorepo'

vi.setConfig({ testTimeout: 180_000 })

const sdkPackage = `${sdkFolder}/package.json`
const mcpPackage = `${mcpFolder}/package.json`

/**
 * Replace text in a file that must contain it.
 * @param cwd - Repository root.
 * @param file - Path relative to the root.
 * @param from - Text to replace.
 * @param to - New text.
 * @returns A lazy edit.
 */
const edit = (cwd: string, file: string, from: string, to: string) =>
  Effect.gen(function* () {
    const text = yield* readText(`${cwd}/${file}`)
    expect(text).toContain(from)
    yield* writeFiles(cwd, { [file]: text.replaceAll(from, to) })
  })

/**
 * Pick the diagnostics about `package.json`.
 * @param result - `result` of a `--json` document.
 * @param result.diagnostics - Every diagnostic of the run.
 * @returns Their codes and messages.
 */
const reported = (result: {
  readonly diagnostics: ReadonlyArray<{ code: string; message: string }>
}) =>
  result.diagnostics
    .filter(({ code }) => /PACKAGE_JSON|INSTALL/.test(code))
    .map(({ code, message }) => `${code} ${message}`)

it.effect('a changed version and an added script stay', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    yield* edit(cwd, sdkPackage, '"zod": "4.4.3"', '"zod": "4.9.9"')
    yield* edit(
      cwd,
      sdkPackage,
      '"private"',
      '"scripts": { "own": "x" },\n  "private"',
    )
    const edited = yield* readText(`${cwd}/${sdkPackage}`)
    const result = yield* generated(cwd, 'sdk')
    expect(yield* readText(`${cwd}/${sdkPackage}`)).toBe(edited)
    expect(reported(result)).toEqual([
      expect.stringMatching(
        /^PACKAGE_JSON_DIFFERS .*dependencies\.zod.*4\.9\.9.*4\.4\.3/,
      ),
    ])
    const manifest = yield* readJson(cwd, `${sdkFolder}/specemit.manifest.json`)
    const listed = manifest.targets.sdk.files.find(
      (file: { path: string }) => file.path === 'package.json',
    )
    expect(listed.sha256).toBe(
      createHash('sha256').update(edited).digest('hex'),
    )
    expect((yield* generated(cwd, 'sdk')).written).toBe(false)
  }),
)

it.effect('a missing dependency is added with a request to install', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk', 'mcp')
    yield* edit(cwd, mcpPackage, '    "hono": "4.12.8",\n', '')
    yield* edit(cwd, mcpPackage, '"version": "1.0.0"', '"version": "2.0.0"')
    const run = yield* specemit(cwd, ['mcp'])
    expect(run.code).toBe(0)
    expect(run.stderr + run.stdout).toContain('Install the workspace')
    const manifest = yield* readJson(cwd, mcpPackage)
    expect(manifest.dependencies.hono).toBe('4.12.8')
    expect(manifest.version).toBe('2.0.0')
    expect((yield* generated(cwd, 'mcp')).written).toBe(false)
  }),
)

it.effect('a switch to JavaScript reports exports', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    const flags = yield* configure(cwd, {
      ...layoutConfig,
      sdk: { packageName: '@acme/petstore', language: 'javascript' },
    })
    const lines = reported(yield* generatedWith(cwd, flags, 'sdk'))
    expect(lines).toContainEqual(
      expect.stringMatching(/exports\["\."\]\.default.*index\.ts.*index\.js/),
    )
  }),
)

it.effect('a package.json that is not JSON stops the run', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    yield* writeFiles(cwd, { [sdkPackage]: '{ "name": ' })
    const before = yield* snapshot(cwd)
    const run = yield* specemit(cwd, ['sdk'])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain(sdkPackage)
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

/** The app of the sample repository, using the SDK. */
const app: JsonRecord = {
  name: 'web',
  private: true,
  dependencies: { '@acme/petstore': 'workspace:*' },
}

it.effect('a renamed SDK names each package.json with the old name', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ files: { 'apps/web/package.json': app } })
    yield* generated(cwd, 'sdk', 'mcp')
    const flags = yield* configure(cwd, {
      ...layoutConfig,
      sdk: { packageName: '@acme/pets' },
    })
    const stops = (argv: ReadonlyArray<string>, files: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        const before = yield* snapshot(cwd)
        const run = yield* specemit(cwd, [...argv, ...flags])
        expect(run.code).toBe(2)
        for (const file of ['apps/web/package.json', sdkPackage, mcpPackage])
          expect(run.stderr.includes(file)).toBe(files.includes(file))
        expect(yield* snapshot(cwd)).toEqual(before)
      })
    const all = ['apps/web/package.json', sdkPackage, mcpPackage]
    yield* stops(['generate', '-t', 'sdk', '-t', 'mcp'], all)
    yield* stops(['sdk'], all)
    yield* edit(cwd, sdkPackage, '@acme/petstore', '@acme/pets')
    yield* edit(cwd, 'apps/web/package.json', '@acme/petstore', '@acme/pets')
    yield* stops(['sdk'], [mcpPackage])
    yield* edit(cwd, mcpPackage, '"@acme/petstore"', '"@acme/pets"')
    yield* generatedWith(cwd, flags, 'sdk', 'mcp')
  }),
)

it.effect('a renamed MCP package stops the run', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk', 'mcp')
    const flags = yield* configure(cwd, {
      ...layoutConfig,
      mcp: { out: mcpFolder, packageName: '@acme/tools' },
    })
    const run = yield* specemit(cwd, ['mcp', ...flags])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('"mcp.packageName"')
    expect(run.stderr).toContain(mcpPackage)
  }),
)
