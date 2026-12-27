import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import { stringify } from 'yaml'
import fixture from '../../../../fixtures/artifact-workflows/compatibility.json'
import {
  canonicalizeSpecification,
  parseSpecificationInput,
  assertSafeReferences,
  resolveObject,
} from '../specification'
import { ArtifactWorkflowError, stableJson } from '../core'

/**
 * Canonical for contract canonicalization.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
const canonical = (input: unknown) =>
  Effect.runPromise(
    canonicalizeSpecification({
      content: typeof input === 'string' ? input : JSON.stringify(input),
    }),
  )

describe('canonical specification boundary', () => {
  test('JSON and YAML share canonical identity while preserving exact source identity', async () => {
    const json = JSON.stringify(fixture)
    const yaml = stringify(fixture)
    const a = await canonical(json)
    const b = await canonical(yaml)
    expect(a.canonicalSha256).toBe(b.canonicalSha256)
    expect(a.rawSha256).not.toBe(b.rawSha256)
    expect(a.originalSource).toBe(json)
    expect(b.originalSource).toBe(yaml)
    expect(a.operations.map((operation) => operation.key)).toEqual([
      'health',
      'getPet',
      'updatePet',
    ])
    expect(
      a.operations[1]?.parameters.map((parameter) => parameter.in),
    ).toEqual(['path', 'query', 'header', 'cookie'])
  })

  test('upgrades 3.0 nullable and numeric exclusive bounds without mutating the source', async () => {
    const source = {
      openapi: '3.0.3',
      info: fixture.info,
      paths: {},
      components: {
        schemas: {
          Number: {
            type: 'number',
            nullable: true,
            minimum: 1,
            exclusiveMinimum: true,
          },
        },
      },
    }
    const result = await canonical(source)
    expect(result.document.openapi).toMatch(/^3\.1\./)
    expect(result.document).toMatchObject({
      components: {
        schemas: { Number: { type: ['number', 'null'], exclusiveMinimum: 1 } },
      },
    })
    expect(source.openapi).toBe('3.0.3')
  })

  test('upgrades Swagger body, media types, responses, and security', async () => {
    const result = await canonical({
      swagger: '2.0',
      info: fixture.info,
      host: 'example.test',
      basePath: '/v1',
      schemes: ['https'],
      consumes: ['application/json'],
      produces: ['application/json'],
      securityDefinitions: {
        Key: { type: 'apiKey', in: 'header', name: 'X-Key' },
      },
      security: [{ Key: [] }],
      paths: {
        '/pets': {
          post: {
            parameters: [
              {
                name: 'body',
                in: 'body',
                required: true,
                schema: { type: 'object' },
              },
            ],
            responses: {
              200: { description: 'ok', schema: { type: 'string' } },
            },
          },
        },
      },
    })
    expect(result.operations[0]).toMatchObject({
      security: [{ Key: [] }],
      requestBody: {
        required: true,
        content: { 'application/json': { schema: { type: 'object' } } },
      },
      responses: {
        200: {
          content: { 'application/json': { schema: { type: 'string' } } },
        },
      },
    })
  })

  test('preserves reference recursion, examples, extensions and meaningful array order', async () => {
    const source = structuredClone(fixture)
    Object.assign(source.components.schemas, {
      Tree: {
        type: 'object',
        properties: {
          children: {
            type: 'array',
            items: { $ref: '#/components/schemas/Tree' },
          },
        },
      },
    })
    const result = await canonical(source)
    expect(stableJson(result.document)).toContain('#/components/schemas/Tree')
    expect(stableJson({ z: [2, 1], a: 1 })).toBe(
      '{\n  "a": 1,\n  "z": [\n    2,\n    1\n  ]\n}\n',
    )
  })

  test('preserves inherited parameters, security alternatives, anonymous access and server precedence', async () => {
    const source = {
      ...fixture,
      security: [{ Bearer: [] }, {}],
      paths: {
        '/pets/{id}': {
          servers: [{ url: 'https://path.test' }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
            { name: 'q', in: 'query', schema: { type: 'string' } },
          ],
          get: {
            parameters: [
              {
                name: 'q',
                in: 'query',
                required: true,
                schema: { type: 'integer' },
              },
            ],
            responses: { 204: { description: 'ok' } },
          },
          post: {
            security: [],
            servers: [{ url: 'https://operation.test' }],
            responses: { 204: { description: 'ok' } },
          },
        },
      },
      components: {
        securitySchemes: { Bearer: { type: 'http', scheme: 'bearer' } },
      },
    }
    const result = await canonical(source)
    expect(result.operations[0]).toMatchObject({
      security: [{ Bearer: [] }, {}],
      servers: [{ url: 'https://path.test' }],
    })
    expect(result.operations[0]?.parameters).toHaveLength(2)
    expect(result.operations[0]?.parameters[1]).toMatchObject({
      required: true,
      schema: { type: 'integer' },
    })
    expect(result.operations[1]).toMatchObject({
      security: [],
      servers: [{ url: 'https://operation.test' }],
    })
  })

  test('uses stable source identities separately from unique generated identifiers', async () => {
    const source = {
      openapi: '3.1.0',
      info: fixture.info,
      paths: Object.fromEntries(
        ['/a', '/b', '/c'].map((path) => [
          path,
          {
            get: {
              operationId: 'same',
              responses: { 204: { description: 'ok' } },
            },
          },
        ]),
      ),
    }
    const result = await canonical(source)
    expect(result.operations.map((op) => op.key)).toEqual([
      'GET /a',
      'GET /b',
      'GET /c',
    ])
    expect(new Set(result.operations.map((op) => op.operationId)).size).toBe(3)
    expect(
      result.operations.every((op) => op.originalOperationId === 'same'),
    ).toBe(true)
    expect(result.operations).toEqual((await canonical(source)).operations)
  })

  test.each([
    'https://evil.test/schema',
    'file:///etc/passwd',
    '../schema.json',
    '#/components/schemas/Missing',
  ])('rejects unsafe or missing reference %s', async (reference) => {
    await expect(
      canonical({
        ...fixture,
        components: { schemas: { Bad: { $ref: reference } } },
      }),
    ).rejects.toBeInstanceOf(ArtifactWorkflowError)
  })

  test('does not treat example values as active references', () => {
    expect(() =>
      assertSafeReferences({
        example: { $ref: 'https://data.test' },
        'x-data': { $ref: 'file:///data' },
      }),
    ).not.toThrow()
    expect(() =>
      resolveObject({ a: { $ref: '#/a' } }, { $ref: '#/a' }),
    ).toThrow('cannot resolve to itself')
  })

  test('does not hide references in schemas named examples, default or extensions', () => {
    for (const name of ['examples', 'default', 'x-field']) {
      expect(() =>
        assertSafeReferences({
          components: {
            schemas: {
              [name]: {
                type: 'object',
                properties: { [name]: { $ref: 'file:///secret' } },
              },
            },
          },
        }),
      ).toThrow('Only internal')
    }
    expect(() =>
      assertSafeReferences({
        paths: {
          '/a': {
            get: {
              responses: {
                200: {
                  content: {
                    'application/json': {
                      examples: { bad: { $ref: 'https://external.test' } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ).toThrow('Only internal')
  })

  test('bounds reference chains and preserves the BOM in original bytes', async () => {
    /**
     * Schemas for contract canonicalization.
     */
    const schemas = Object.fromEntries(
      Array.from({ length: 66 }, (_, index) => [
        String(index),
        index === 65
          ? { type: 'string' }
          : { $ref: `#/components/schemas/${index + 1}` },
      ]),
    )
    expect(() => assertSafeReferences({ components: { schemas } })).toThrow(
      'traversal limit',
    )
    const source = '\uFEFF' + JSON.stringify(fixture)
    expect(
      (
        await Effect.runPromise(
          canonicalizeSpecification({
            content: new TextEncoder().encode(source),
          }),
        )
      ).originalSource,
    ).toBe(source)
  })

  test.each([
    '{"__proto__": {"polluted":true}}',
    'a: &a\n  x: *a',
    'openapi: 3.1.0\nopenapi: 3.0.0',
    '{nope',
    '',
  ])('rejects hostile or malformed input', (content) => {
    expect(() => parseSpecificationInput({ content })).toThrow(
      ArtifactWorkflowError,
    )
  })

  test('checks actual UTF-8 bytes and structural depth', () => {
    expect(() =>
      parseSpecificationInput({ content: new Uint8Array([0xff]) }),
    ).toThrow('UTF-8')
    expect(() =>
      parseSpecificationInput({
        content: '['.repeat(130) + '0' + ']'.repeat(130),
      }),
    ).toThrow('structure')
    expect(() =>
      parseSpecificationInput({ content: 'x'.repeat(50 * 1024 * 1024 + 1) }),
    ).toThrow('50 MiB')
  })
})
