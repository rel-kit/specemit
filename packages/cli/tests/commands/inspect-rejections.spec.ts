/**
 * Spec for the input failures `SpecSource` reports through `specemit inspect`:
 * a missing file and a 404 URL, every `upload-docs-demo-invalid` fixture
 * (exit 3, with the Swagger 2.0 fixture accepted as the CLI spec requires),
 * the size cap, and external `$ref` bundling with and without `--no-bundle`
 * (a bundled document keeps its JSON or YAML source format).
 * Runs use a recording platform; nothing touches the network.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  readText,
  runCommand,
  tempDir,
  writeFiles,
} from '../support/harness'

it.effect('exits 3 for a missing file and a 404 URL', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const missing = yield* runCommand(['inspect', './nope.yaml'], { cwd })
    const notFound = yield* runCommand(
      ['inspect', 'https://specs.example.test/missing.json'],
      { cwd },
    )
    expect([missing.code, notFound.code]).toEqual([3, 3])
    expect(missing.stderr).toContain('file not found')
    expect(notFound.stderr).toContain('HTTP 404')
    expect(missing.stdout + notFound.stdout).toBe('')
  }),
)

it.effect.each([
  'malformed-json.json',
  'malformed-yaml.yaml',
  'unresolved-external-reference.yaml',
  'empty-operations.json',
])('exits 3 for the invalid fixture %s', (name) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['inspect', fixture(`upload-docs-demo-invalid/${name}`), '--json'],
      { cwd, json: true },
    )
    expect(run.code).toBe(3)
    expect(JSON.parse(run.stdout)).toMatchObject({
      ok: false,
      error: { exitCode: 3, phase: 'input' },
    })
  }),
)

it.effect(
  'exits 3 for oversize-metadata.json served with its declared 50 MiB + 1 size',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const raw = yield* readText(
        fixture('upload-docs-demo-invalid/oversize-metadata.json'),
      )
      const declared = String(JSON.parse(raw).info['x-upload-test'].sizeBytes)
      const url = 'https://specs.example.test/oversize.json'
      const run = yield* runCommand(['inspect', url], {
        cwd,
        http: { [url]: { body: raw, headers: { 'content-length': declared } } },
      })
      expect(run.code).toBe(3)
      expect(run.stderr).toContain('SPEC_TOO_LARGE')
    }),
)

it.effect(
  'accepts unsupported-openapi-version.json, which is Swagger 2.0, and rejects OpenAPI 4.0',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'future.json': JSON.stringify({
          openapi: '4.0.0',
          info: { title: 'F', version: '1' },
          paths: {},
        }),
      })
      const swagger = yield* runCommand(
        [
          'inspect',
          fixture('upload-docs-demo-invalid/unsupported-openapi-version.json'),
        ],
        { cwd },
      )
      const future = yield* runCommand(['inspect', 'future.json'], { cwd })
      expect(swagger.code).toBe(0)
      expect(future.code).toBe(3)
      expect(future.stderr).toContain('UNSUPPORTED_SPECIFICATION_VERSION')
    }),
)

it.effect('bundles an external $ref and fails with --no-bundle naming it', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'api/openapi.yaml': [
        'openapi: 3.1.0',
        'info: { title: Split API, version: "1" }',
        'paths:',
        '  /pets:',
        '    get:',
        '      operationId: listPets',
        '      responses:',
        '        "200":',
        '          description: ok',
        '          content:',
        '            application/json:',
        '              schema: { $ref: "./schemas.yaml#/Pet" }',
      ].join('\n'),
      'api/schemas.yaml':
        'Pet:\n  type: object\n  properties:\n    name: { type: string }\n',
    })
    const bundled = yield* runCommand(
      ['inspect', 'api/openapi.yaml', '--json'],
      { cwd, json: true },
    )
    const blocked = yield* runCommand(
      ['inspect', 'api/openapi.yaml', '--no-bundle', '--json'],
      { cwd, json: true },
    )
    expect(bundled.code).toBe(0)
    expect(JSON.parse(bundled.stdout).result.sourceFormat).toBe('openapi-yaml')
    expect(blocked.code).toBe(3)
    expect(JSON.parse(blocked.stdout).error.diagnostics[0]).toMatchObject({
      code: 'OPENAPI_EXTERNAL_REF_BLOCKED',
      message: expect.stringContaining('./schemas.yaml#/Pet'),
    })
  }),
)

it.effect(
  'a bundled specification keeps its source format, even when a schema is referenced twice',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const pet = { $ref: './schemas.json#/Pet' }
      const ok = (schema: object) => ({
        description: 'ok',
        content: { 'application/json': { schema } },
      })
      const document = {
        openapi: '3.1.0',
        info: { title: 'Split API', version: '1' },
        paths: {
          '/pets': {
            get: { operationId: 'listPets', responses: { 200: ok(pet) } },
          },
          '/pet': {
            get: { operationId: 'getPet', responses: { 200: ok(pet) } },
          },
        },
      }
      yield* writeFiles(cwd, {
        'openapi.json': JSON.stringify(document),
        'schemas.json': JSON.stringify({
          Pet: { type: 'object', properties: { name: { type: 'string' } } },
        }),
        // The same document as YAML: JSON is valid YAML 1.2, but this file is not JSON-shaped.
        'openapi.yaml': `# split\n${JSON.stringify(document)}`,
      })
      const formats = []
      for (const file of ['openapi.json', 'openapi.yaml']) {
        const run = yield* runCommand(['inspect', file, '--json'], {
          cwd,
          json: true,
        })
        expect(run.code).toBe(0)
        formats.push(JSON.parse(run.stdout).result.sourceFormat)
      }
      expect(formats).toEqual(['openapi-json', 'openapi-yaml'])
    }),
)
