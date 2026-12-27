/**
 * Spec for `specemit inspect` with valid input: JSON, YAML, Swagger 2.0 and
 * Postman inputs, stdin, and URLs with headers, plus its `--help`. Rejected
 * input is covered by `inspect-rejections.spec.ts`. Runs go through the
 * real command tree with a recording platform; nothing touches the network.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fixture, readText, runCommand, tempDir } from '../support/harness'

/**
 * Parse the single `--json` document a run printed.
 * @param stdout - Captured stdout.
 * @returns The `result` object of the document.
 */
const result = (stdout: string) => JSON.parse(stdout).result

it.effect('reports a JSON OpenAPI 3.0 file', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['inspect', fixture('petstore-v3.json'), '--json'],
      { cwd, json: true },
    )
    expect(run.code).toBe(0)
    expect(result(run.stdout)).toMatchObject({
      title: 'Swagger Petstore - OpenAPI 3.0',
      sourceFormat: 'openapi-json',
      operations: 19,
      openapiVersion: expect.stringMatching(/^3\.1\./),
    })
  }),
)

it.effect(
  'reports a YAML file, a Swagger 2.0 file and a Postman collection',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const yaml = yield* runCommand(
        ['inspect', fixture('upload-docs-demo-v3.yaml'), '--json'],
        { cwd, json: true },
      )
      // The only Swagger 2.0 fixture is named for the hosted upload's old rejection; the CLI accepts it.
      const swagger = yield* runCommand(
        [
          'inspect',
          fixture('upload-docs-demo-invalid/unsupported-openapi-version.json'),
          '--json',
        ],
        { cwd, json: true },
      )
      const postman = yield* runCommand(
        [
          'inspect',
          fixture(
            'artifact-workflows/postman-repeated-request-no-responses.json',
          ),
          '--json',
        ],
        { cwd, json: true },
      )
      expect([yaml.code, swagger.code, postman.code]).toEqual([0, 0, 0])
      expect(result(yaml.stdout).sourceFormat).toBe('openapi-yaml')
      expect(result(swagger.stdout)).toMatchObject({
        sourceVersion: '2.0',
        openapiVersion: expect.stringMatching(/^3\.1\./),
      })
      expect(result(postman.stdout).sourceFormat).toBe('postman-collection')
    }),
)

it.effect('reads stdin with -', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const stdin = yield* readText(fixture('upload-docs-demo-v3.json'))
    const run = yield* runCommand(['inspect', '-', '--json'], {
      cwd,
      json: true,
      stdin,
    })
    expect(run.code).toBe(0)
    expect(result(run.stdout).source).toEqual({
      kind: 'stdin',
      location: 'stdin',
    })
  }),
)

it.effect('fetches a URL with --header and redacts its query string', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const body = yield* readText(fixture('petstore-v3.json'))
    const url = 'https://specs.example.test/openapi.json?token=abc'
    const run = yield* runCommand(
      ['inspect', url, '-H', 'Authorization: Bearer s3cret', '--json'],
      {
        cwd,
        json: true,
        http: { [url]: { body } },
      },
    )
    expect(run.code).toBe(0)
    expect(run.requests[0]?.headers.authorization).toBe('Bearer s3cret')
    expect(result(run.stdout).source.location).toBe(
      'https://specs.example.test/openapi.json',
    )
    expect(run.stdout + run.stderr).not.toContain('s3cret')
  }),
)

it.effect('--help lists the argument and every shared option', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['inspect', '--help'], { cwd })
    expect(run.code).toBe(0)
    for (const option of [
      '<spec>',
      '--config',
      '--out',
      '--header',
      '--timeout',
      '--no-bundle',
      '--force',
      '--dry-run',
      '--yes',
      '--json',
    ])
      expect(run.stdout).toContain(option.replace(/[<>]/g, ''))
  }),
)
