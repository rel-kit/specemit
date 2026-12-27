import { describe, expect, test } from 'bun:test'
import { upgrade } from '@scalar/openapi-upgrader'
import { validate } from '@scalar/openapi-validator'
import { convert } from '@scalar/postman-to-openapi'
import { McpServer } from '@modelcontextprotocol/server'
import { toStandardJsonSchema } from '@valibot/to-json-schema'
import * as v from 'valibot'
import * as z from 'zod/v4'

describe('artifact dependency compatibility', () => {
  test('upgrades schemas semantically to the explicit 3.1 target', () => {
    const source = {
      openapi: '3.0.3',
      info: { title: 'Upgrade', version: '1' },
      paths: {},
      components: {
        schemas: {
          Value: {
            type: 'number',
            nullable: true,
            minimum: 1,
            exclusiveMinimum: true,
          },
        },
      },
    }
    const upgraded = upgrade(structuredClone(source), '3.1')
    expect(upgraded.openapi).toStartWith('3.1.')
    expect(upgraded.components?.schemas?.Value).toMatchObject({
      type: ['number', 'null'],
      exclusiveMinimum: 1,
    })
    expect(source.components.schemas.Value.nullable).toBe(true)
    expect(validate(upgraded).valid).toBe(true)
  })

  test('imports a collection without requiring a Postman-generated UUID', () => {
    const document = convert({
      info: {
        name: 'Import',
        schema:
          'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      },
      item: [
        {
          name: 'Health',
          request: { method: 'GET', url: 'https://api.example.test/health' },
        },
      ],
    })
    expect(document.openapi).toStartWith('3.1.')
    expect(document.paths?.['/health']?.get).toBeDefined()
    expect(validate(document).valid).toBe(true)
  })

  test('registers runtime-validating Zod and Valibot schemas with MCP v2', async () => {
    const server = new McpServer({ name: 'compatibility', version: '1' })
    const zod = z.object({ count: z.number().int().min(1) })
    const valibot = toStandardJsonSchema(
      v.object({ count: v.pipe(v.number(), v.integer(), v.minValue(1)) }),
    )
    for (const [name, schema] of [
      ['zod', zod],
      ['valibot', valibot],
    ] as const) {
      server.registerTool(name, { inputSchema: schema }, async () => ({
        content: [],
      }))
      expect(
        (await schema['~standard'].validate({ count: 0 })).issues,
      ).toBeDefined()
      expect(
        (await schema['~standard'].validate({ count: 1 })).issues,
      ).toBeUndefined()
    }
    await server.close()
  })
})
