/**
 * Support for the monorepo layout specs: a small workspace with one app and a
 * `specemit.config.json` that sets the layout, and helpers to run the CLI in it
 * and to read the JSON files it writes.
 */
import { expect } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import type { JsonRecord } from '../../src/json.types'
import { fixture, readText, runCommand, writeFiles } from './harness'
import type { RunOptions } from './harness.types'
import type { MonorepoParts } from './monorepo.types'
import { repository } from './workspace'

/** SDK package folder of the sample repository. */
export const sdkFolder = 'packages/petstore'

/** MCP package folder of the sample repository. */
export const mcpFolder = 'packages/petstore-mcp'

/** Configuration of the sample repository. */
export const layoutConfig: JsonRecord = {
  layout: 'monorepo',
  input: fixture('petstore-v3.json'),
  out: sdkFolder,
  sdk: { packageName: '@acme/petstore' },
  mcp: { out: mcpFolder, packageName: '@acme/petstore-mcp' },
}

/**
 * Write another configuration next to the repository's own. It gets a file of
 * its own because the loader reads each path once per process.
 * @param cwd - Repository root.
 * @param config - Complete configuration.
 * @param file - File name; a spec that changes the configuration twice needs two.
 * @returns The flags that select it.
 */
export const configure = (
  cwd: string,
  config: JsonRecord,
  file = 'changed.json',
) =>
  Effect.as(writeFiles(cwd, { [file]: JSON.stringify(config) }), [
    '--config',
    file,
  ])

/**
 * Write the sample repository.
 * @param parts - What differs from the default one.
 * @returns Its absolute root, removed when the test's scope closes.
 */
export const monorepo = ({
  packageManager = 'bun@1.5.0',
  config = {},
  files = {},
}: MonorepoParts = {}) =>
  repository({
    'package.json': {
      name: 'acme',
      private: true,
      packageManager,
      workspaces: ['apps/*', 'packages/*'],
    },
    'apps/web/package.json': { name: 'web', private: true },
    'specemit.config.json': { ...layoutConfig, ...config },
    ...files,
  })

/**
 * Run the CLI in a repository with the JSON reporter.
 * @param cwd - Repository root.
 * @param argv - Arguments after `specemit`.
 * @param options - Other run options.
 * @returns The outcome.
 */
export const specemit = (
  cwd: string,
  argv: ReadonlyArray<string>,
  options: Omit<RunOptions, 'cwd'> = {},
) => runCommand(argv, { cwd, ...options })

/**
 * Generate targets with more flags and require success.
 * @param cwd - Repository root.
 * @param flags - Flags such as those of `configure`.
 * @param targets - Targets to generate.
 * @returns The `result` of the `--json` document.
 */
export const generatedWith = (
  cwd: string,
  flags: ReadonlyArray<string>,
  ...targets: ReadonlyArray<string>
) =>
  Effect.gen(function* () {
    const run = yield* specemit(
      cwd,
      ['generate', ...targets.flatMap((t) => ['-t', t]), '--json', ...flags],
      { json: true },
    )
    expect(run.stderr + run.stdout).not.toContain('"ok":false')
    expect(run.code).toBe(0)
    return JSON.parse(run.stdout).result
  })

/**
 * Generate targets and require success.
 * @param cwd - Repository root.
 * @param targets - Targets to generate.
 * @returns The `result` of the `--json` document.
 */
export const generated = (cwd: string, ...targets: ReadonlyArray<string>) =>
  generatedWith(cwd, [], ...targets)

/**
 * Read a JSON file of a repository.
 * @param cwd - Repository root.
 * @param file - Path relative to the root.
 * @returns The parsed value, for assertions.
 */
export const readJson = (cwd: string, file: string) =>
  Effect.map(readText(`${cwd}/${file}`), (text) => JSON.parse(text))
