/**
 * Spec for the interactive 401/403 header prompt (task 2.11): a protected URL
 * that answers 401 is retried once with the masked answer, the run succeeds,
 * and the value appears nowhere — not in stdout, stderr, the manifest, the
 * config written by `init`, or any file. Without a terminal the 401 is an
 * unreachable input (exit 3) that tells the user to pass `--header`.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import type { HttpRoute } from './support/harness'
import {
  fixture,
  readText,
  runCommand,
  snapshot,
  tempDir,
} from './support/harness'

const url = 'https://private.example.test/openapi.json'
const token = 'Bearer prompt-entered-secret'

/**
 * A route that answers 401 unless the expected Authorization header is sent.
 * @param body - Specification served once authorized.
 * @returns The route.
 */
const protectedRoute =
  (body: string): HttpRoute =>
  (headers) =>
    headers.authorization === token
      ? { body }
      : { status: 401, body: 'unauthorized' }

it.effect('retries with the masked answer and never stores or prints it', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const body = yield* readText(fixture('petstore-v3.json'))
    const http = { [url]: protectedRoute(body) }
    const convert = yield* runCommand(['convert', url, '-o', 'out'], {
      cwd,
      http,
      answers: { header: token },
    })
    expect(convert.code).toBe(0)
    expect(convert.requests.map((r) => r.headers.authorization)).toEqual([
      undefined,
      token,
    ])
    const init = yield* runCommand(
      ['init', url, '-t', 'openapi', '-o', 'out'],
      { cwd, http, answers: { header: token } },
    )
    expect(init.code).toBe(0)
    const files = yield* snapshot(cwd)
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        'out/specemit.manifest.json',
        'specemit.config.ts',
      ]),
    )
    for (const content of Object.values(files))
      expect(content).not.toContain('prompt-entered-secret')
    for (const run of [convert, init])
      expect(run.stdout + run.stderr).not.toContain('prompt-entered-secret')
  }),
)

it.effect('accepts "Name: value" answers for other header names', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const body = yield* readText(fixture('petstore-v3.json'))
    const http = {
      [url]: (h: Readonly<Record<string, string>>) =>
        h['x-api-key'] === 'k1' ? { body } : { status: 403 },
    }
    const run = yield* runCommand(['inspect', url], {
      cwd,
      http,
      answers: { header: 'X-Api-Key: k1' },
    })
    expect(run.code).toBe(0)
  }),
)

it.effect(
  'a second refusal and a non-interactive 401 exit 3 and name --header',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const http = { [url]: { status: 401 } }
      const refused = yield* runCommand(['inspect', url], {
        cwd,
        http,
        answers: { header: 'wrong' },
      })
      const ci = yield* runCommand(['inspect', url], { cwd, http })
      expect([refused.code, ci.code]).toEqual([3, 3])
      expect(ci.stderr).toContain('--header')
      expect(refused.stderr + refused.stdout).not.toContain('wrong')
    }),
)
