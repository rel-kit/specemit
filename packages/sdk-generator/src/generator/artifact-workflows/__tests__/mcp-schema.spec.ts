import { describe, expect, test } from 'bun:test'
import { mkdtemp, writeFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createMcpSchemaEmitter } from '../../generate/schemaEmitter'
import { selectMcpOperations } from '../selection'
import { extractOperations } from '../specification'
import { McpServer, InMemoryTransport } from '@modelcontextprotocol/server'
import { Client } from '@modelcontextprotocol/client'
import ts from 'typescript'

/**
 * Cases used by MCP generation and execution.
 */
const cases: {
  /**
   * Name retained by the MCP generation and execution contract.
   */
  name: string

  /**
   * Executable validation contract for schema at the MCP generation and execution boundary.
   */
  schema: unknown

  /**
   * Valid retained by the MCP generation and execution contract.
   */
  valid: unknown[]

  /**
   * Invalid retained by the MCP generation and execution contract.
   */
  invalid: unknown[]
}[] = [
  {
    name: 'empty',
    schema: { type: 'object', additionalProperties: false },
    valid: [{}],
    invalid: [null, [], { extra: 1 }],
  },
  {
    name: 'groups',
    schema: {
      type: 'object',
      properties: {
        pathParams: {
          type: 'object',
          properties: { id: { type: 'string', minLength: 1 } },
          required: ['id'],
          additionalProperties: false,
        },
        queryParams: {
          type: 'object',
          properties: { id: { type: 'integer', minimum: 1 } },
        },
      },
      required: ['pathParams'],
      additionalProperties: false,
    },
    valid: [
      { pathParams: { id: 'x' } },
      { pathParams: { id: 'x' }, queryParams: { id: 1 } },
    ],
    invalid: [
      {},
      { pathParams: { id: '' } },
      { pathParams: { id: 'x' }, queryParams: { id: 0 } },
    ],
  },
  {
    name: 'nullable',
    schema: { type: ['string', 'null'], enum: ['a', null] },
    valid: ['a', null],
    invalid: ['b', 0],
  },
  {
    name: 'numeric',
    schema: {
      type: 'number',
      exclusiveMinimum: 1,
      exclusiveMaximum: 5,
      multipleOf: 0.5,
    },
    valid: [1.5, 4.5],
    invalid: [1, 5, 2.1],
  },
  {
    name: 'array',
    schema: {
      type: 'array',
      items: { type: 'integer' },
      minItems: 1,
      maxItems: 3,
      uniqueItems: true,
    },
    valid: [[1], [1, 2]],
    invalid: [[], [1, 1], [1, 2, 3, 4]],
  },
  {
    name: 'record',
    schema: {
      type: 'object',
      additionalProperties: { type: 'string' },
      required: ['must'],
      minProperties: 1,
    },
    valid: [{ must: 'yes' }, { must: 'yes', extra: 'y' }],
    invalid: [{}, { must: 1 }],
  },
  {
    name: 'union',
    schema: { oneOf: [{ type: 'number' }, { type: 'integer' }] },
    valid: [1.5],
    invalid: [1, 'x'],
  },
  {
    name: 'intersection',
    schema: {
      allOf: [
        {
          type: 'object',
          required: ['a'],
          properties: { a: { type: 'string' } },
        },
        { type: 'object', properties: { b: { type: 'integer' } } },
      ],
    },
    valid: [{ a: 'x', b: 1 }],
    invalid: [{}, { a: 'x', b: '1' }],
  },
  {
    name: 'recursive',
    schema: { $ref: '#/components/schemas/Tree' },
    valid: [{ value: 'x', children: [{ value: 'y' }] }],
    invalid: [{ value: 'x', children: [{ value: 1 }] }],
  },
]

describe('MCP schema backend parity', () => {
  for (const backend of ['zod', 'valibot'] as const)
    test(`${backend} compiles and enforces required inputs, compositions and recursion`, async () => {
      const directory = await mkdtemp(path.join(tmpdir(), 'specemit-schema-'))
      try {
        const emitter = createMcpSchemaEmitter(
          {
            components: {
              schemas: {
                Tree: {
                  type: 'object',
                  properties: {
                    value: { type: 'string' },
                    children: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Tree' },
                    },
                  },
                  required: ['value'],
                },
              },
            },
          },
          backend,
        )

        /**
         * Schemas for MCP generation and execution.
         */
        const schemas = cases.map(
          (item) =>
            `${JSON.stringify(item.name)}: ${emitter.standard(emitter.emit(item.schema, 'input', '/input'), item.schema)}`,
        )
        const source = `${emitter.source()}\nexport const schemas = {${schemas.join(',\n')}};`
        if (backend === 'valibot') expect(source).not.toContain('zod')
        await symlink(
          path.resolve(import.meta.dir, '../../../../../../node_modules'),
          path.join(directory, 'node_modules'),
          'dir',
        )
        await writeFile(path.join(directory, 'schemas.ts'), source)
        const generated = (await import(
          path.join(directory, 'schemas.ts')
        )) as {
          /**
           * Schemas retained by the MCP generation and execution contract.
           */
          schemas: Record<
            string,
            import('@modelcontextprotocol/server').StandardSchemaWithJSON
          >
        }
        for (const item of cases) {
          const schema = generated.schemas[item.name]!
          for (const value of item.valid)
            expect(
              await schema['~standard'].validate(value),
              `${backend}:${item.name}: valid ${JSON.stringify(value)}`,
            ).not.toHaveProperty('issues')
          for (const value of item.invalid)
            expect(
              await schema['~standard'].validate(value),
              `${backend}:${item.name}: invalid ${JSON.stringify(value)}`,
            ).toHaveProperty('issues')
        }
        const config = ts.parseJsonConfigFileContent(
          {
            compilerOptions: {
              target: 'ES2022',
              module: 'ESNext',
              moduleResolution: 'Bundler',
              strict: true,
              skipLibCheck: true,
              noEmit: true,
              types: [],
            },
            include: ['schemas.ts'],
          },
          ts.sys,
          directory,
        )
        const program = ts.createProgram(config.fileNames, config.options)
        expect(
          ts
            .getPreEmitDiagnostics(program)
            .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')),
        ).toEqual([])
        const server = new McpServer({
          name: 'schema-parity',
          version: '1.0.0',
        })
        const client = new Client({
          name: 'schema-parity-tests',
          version: '1.0.0',
        })
        const [serverTransport, clientTransport] =
          InMemoryTransport.createLinkedPair()
        try {
          // MCP tool input is always an object, even when individual schema tests use primitives.
          server.registerTool(
            'empty',
            { inputSchema: generated.schemas.empty! },
            async () => ({ content: [] }),
          )
          server.registerTool(
            'recursive',
            { inputSchema: generated.schemas.recursive! },
            async () => ({ content: [] }),
          )
          await server.connect(serverTransport)
          await client.connect(clientTransport)
          expect(
            (await client.listTools()).tools.map((tool) => tool.name),
          ).toEqual(['empty', 'recursive'])
        } finally {
          await client.close()
          await server.close()
        }
      } finally {
        await rm(directory, { recursive: true, force: true })
      }
    })
  test('warns about unenforced constraints instead of blocking generation', () => {
    for (const backend of ['zod', 'valibot'] as const) {
      const emitter = createMcpSchemaEmitter({}, backend)
      const schema = { type: 'object', patternProperties: { '^x-': {} } }
      expect(() => emitter.emit(schema, 'input', '/s')).not.toThrow()
      emitter.emit(schema, 'output', '/s')
      expect(emitter.diagnostics).toEqual([
        expect.objectContaining({
          code: 'SCHEMA_INPUT_CONSTRAINT_NOT_ENFORCED',
          severity: 'warning',
          pointer: '/s/patternProperties',
        }),
        expect.objectContaining({
          code: 'MCP_OUTPUT_SCHEMA_DEGRADED',
          severity: 'warning',
          pointer: '/s/patternProperties',
        }),
      ])
    }
  })
  test('inherits referenced types for sibling constraints and accepts custom formats', () => {
    for (const backend of ['zod', 'valibot'] as const) {
      const emitter = createMcpSchemaEmitter(
        { components: { schemas: { Currency: { type: 'string' } } } },
        backend,
        new Map([['input:#/components/schemas/Currency', 'CurrencyInput']]),
      )
      expect(
        emitter.emit(
          {
            $ref: '#/components/schemas/Currency',
            minLength: 3,
            format: 'uuid4',
          },
          'input',
          '/currency',
        ),
      ).toMatch(/min(?:Length)?\(3\)/)
    }
  })
  test('intersects filters, gives exclusions precedence, and applies tool limits', () => {
    const operations = extractOperations({
      paths: Object.fromEntries(
        Array.from({ length: 501 }, (_, i) => [
          `/item-${i}`,
          {
            get: {
              operationId: `item${i}`,
              tags: [i % 2 ? 'odd' : 'even'],
              deprecated: i === 0,
              'x-internal': i === 1,
              responses: { 204: { description: 'ok' } },
            },
          },
        ]),
      ),
    })
    expect(selectMcpOperations(operations).selected).toHaveLength(499)
    expect(
      selectMcpOperations(operations, {
        includeDeprecated: true,
        includeInternal: true,
      }).diagnostics.map((d) => d.code),
    ).toContain('MCP_TOOL_LIMIT')
    expect(
      selectMcpOperations(operations, {
        tags: ['even'],
        operationIds: ['item2', 'item4'],
        excludeOperationIds: ['item4'],
        methods: ['get'],
      }).selected.map((op) => op.operationId),
    ).toEqual(['item2'])
    expect(
      selectMcpOperations(operations, { methods: ['POST'] }).diagnostics[0]
        ?.code,
    ).toBe('MCP_EMPTY_SELECTION')
    expect(
      selectMcpOperations(operations, { acknowledgeLargeSelection: true })
        .backgroundRequired,
    ).toBe(true)
  })
})
