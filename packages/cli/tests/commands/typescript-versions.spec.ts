/**
 * Spec for the TypeScript versions generated output compiles on: the SDK and
 * the MCP project of a contract with binary and multipart bodies pass strict
 * type-checking on the pinned TypeScript 5.5.3, where `Uint8Array` is not
 * generic, and on TypeScript 7, where `Uint8Array<ArrayBufferLike>` and the
 * `Buffer` of older Node types are not accepted as a `BlobPart` or a request
 * body.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createRequire } from 'node:module'
import { fixture, runCommand, tempDir } from '../support/harness'
import {
  compilerScript,
  compilerSpawner,
  type SpawnedCommand,
} from '../support/spawner'

/** These specs run the real generators and `tsc`, so the limit is explicit: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const require = createRequire(import.meta.url)
const binaryContract = fixture('artifact-workflows/serialization.json')

it.effect.each([
  ['sdk', 'typescript', /^5\.5\./],
  ['sdk', 'typescript-7', /^7\./],
  ['mcp', 'typescript', /^5\.5\./],
  ['mcp', 'typescript-7', /^7\./],
] as const)('%s output type-checks with %s', ([target, compiler, version]) =>
  Effect.gen(function* () {
    expect(require(`${compiler}/package.json`).version).toMatch(version)
    const cwd = yield* tempDir
    const calls: Array<SpawnedCommand> = []
    const run = yield* runCommand(
      [target, binaryContract, '--verify', '-o', 'out'],
      { cwd, spawner: compilerSpawner(compiler, calls) },
    )
    expect(run.stderr).not.toMatch(/error TS\d+/)
    expect(run.code).toBe(0)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.args).toContain(compilerScript(compiler))
  }),
)
