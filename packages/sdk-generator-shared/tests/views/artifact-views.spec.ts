/**
 * Spec for the generated-output view derivations shared by the hosted viewer
 * and the CLI preview: the MCP tools table (boolean annotations only), the
 * flattened Postman requests with folder paths and rebuilt URLs, the variable
 * names of a `.env.example`, and the MCP client instructions per transport.
 */
import { expect, it } from '@effect/vitest'
import {
  environmentVariableNames,
  mcpClientInstructions,
  mcpToolViews,
  postmanRequestViews,
} from '../../src/artifact-views'
import type { McpRuntimeDefinition } from '../../src/generator/artifact-workflows/mcp-runtime.types'

const definition: McpRuntimeDefinition = {
  schemaVersion: 1,
  name: 'pets',
  source: { rawSha256: 'a'.repeat(64), canonicalSha256: 'b'.repeat(64) },
  timeoutMs: 30_000,
  authentication: [],
  serverEnvironment: {},
  components: { schemas: { Pet: { type: 'object' } } },
  tools: [
    {
      name: 'listPets',
      description: 'List pets',
      inputSchema: { type: 'object' },
      outputSchema: { type: 'array' },
      annotations: { readOnlyHint: true, title: 'not a flag' },
      operation: {
        id: 'listPets',
        method: 'GET',
        path: '/pets',
        parameters: [],
        servers: [],
        security: [],
      },
    },
  ],
}

it('lists MCP tools with their operation and boolean annotations', () => {
  expect(mcpToolViews(undefined)).toEqual({ components: {}, tools: [] })
  expect(mcpToolViews(definition)).toEqual({
    components: { schemas: { Pet: { type: 'object' } } },
    tools: [
      {
        annotations: { readOnlyHint: true },
        description: 'List pets',
        inputSchema: { type: 'object' },
        method: 'GET',
        name: 'listPets',
        outputSchema: { type: 'array' },
        path: '/pets',
      },
    ],
  })
})

/** A collection with a folder, a raw URL and an item without a method. */
const collection = {
  item: [
    {
      name: 'pets',
      item: [
        {
          name: 'List',
          request: {
            method: 'GET',
            url: {
              protocol: 'https',
              host: ['api', 'test'],
              path: ['pets'],
              query: [
                { key: 'limit', value: '5' },
                { key: 'off', value: '1', disabled: true },
              ],
            },
          },
        },
      ],
    },
    {
      name: 'Raw',
      request: { method: 'POST', url: { raw: '{{baseUrl}}/pets' } },
      response: [{ code: 201 }],
    },
    { name: 'No method', request: {} },
  ],
}

it('flattens Postman folders and rebuilds URLs', () => {
  const requests = postmanRequestViews(collection)

  expect(
    requests.map(({ folder, identity, method, name, url }) => ({
      folder,
      identity,
      method,
      name,
      url,
    })),
  ).toEqual([
    {
      folder: 'pets',
      identity: '0.0',
      method: 'GET',
      name: 'List',
      url: 'https://api.test/pets?limit=5',
    },
    {
      folder: '',
      identity: '1',
      method: 'POST',
      name: 'Raw',
      url: '{{baseUrl}}/pets',
    },
  ])
  expect(requests[1]?.responses).toEqual([{ code: 201 }])
  expect(postmanRequestViews(undefined)).toEqual([])
})

it('reads .env.example variable names and MCP client instructions', () => {
  expect(
    environmentVariableNames('A_URL=\n# comment\nlower=1\nB_TOKEN=x'),
  ).toEqual(['A_URL', 'B_TOKEN'])
  expect(environmentVariableNames(undefined)).toEqual([])
  expect(mcpClientInstructions('stdio').startCommand).toBeUndefined()
  expect(mcpClientInstructions('both').healthUrl).toBe(
    'http://127.0.0.1:8787/health',
  )
})
