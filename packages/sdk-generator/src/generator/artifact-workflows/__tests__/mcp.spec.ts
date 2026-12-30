import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { format } from 'prettier'
import { prettierOptionsFor } from '@specemit/sdk-generator-shared/formatting/code-formatter.config'
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client'
import type { Hono } from 'hono'
import { InMemoryTransport, type McpServer } from '@modelcontextprotocol/server'
import { canonicalizeSpecification } from '../specification'
import { generateMcp } from '../mcp'
import { verifyMcpFiles } from '../verification'
import {
  createRuntimeMcpServer,
  mcpRuntimeDefinitionSchema,
} from '../mcp-runtime'
import fixture from '../../../../fixtures/artifact-workflows/compatibility.json'

describe('generated MCP projects', () => {
  test('strict compilation, protocol calls, serialization and deterministic artifacts', async () => {
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({ content: JSON.stringify(fixture) }),
    )
    const artifact = await Effect.runPromise(generateMcp(canonical))

    /**
     * Paths for MCP generation and execution.
     */
    const paths = artifact.files.map(({ path }) => path)
    expect(paths).toContain('src/index.ts')
    expect(paths).toContain('src/server.ts')
    expect(paths).toContain('src/mcp/tool-registrar.ts')
    expect(paths).toContain('src/mcp/tool-response.ts')
    expect(paths).toContain('src/utils/http.ts')
    expect(paths).toContain('src/sdk/index.ts')
    expect(paths).toContain('src/sdk/resources/pets/pets.ts')
    expect(paths).toContain('src/sdk/resources/pets/pets.types.ts')
    expect(paths).toContain('src/sdk/resources/pets/pets.schemas.ts')
    expect(paths).toContain('src/sdk/resources/pets/pets.tools.ts')
    expect(paths.some((name) => name.startsWith('src/api/'))).toBe(false)
    expect(paths).not.toContain('src/sdk/core/BaseHttpRequest.ts')
    expect(paths).not.toContain('src/sdk/core/FetchHttpRequest.ts')
    expect(
      artifact.files.find(
        ({ path }) => path === 'src/sdk/resources/pets/pets.tools.ts',
      )?.content,
    ).toContain('extends ToolRegistrar(Pets, petsSchemas)')
    const petsResource = artifact.files.find(
      ({ path }) => path === 'src/sdk/resources/pets/pets.ts',
    )?.content
    expect(petsResource).not.toContain('const security =')
    expect(petsResource).not.toContain('resolveSecurity')
    expect(petsResource).not.toContain('https://api.example.test/v1')
    expect(
      artifact.files.find(({ path }) => path === 'README.md')?.content,
    ).toContain('curl --fail http://127.0.0.1:8787/health')
    expect(
      artifact.files.find(({ path }) => path === 'src/index.ts')?.content,
    ).toContain('httpConfigFromEnvironment()')
    expect(
      artifact.files.find(({ path }) => path === 'package.json')?.content,
    ).toContain('"dev": "bun run src/index.ts --http"')
    expect(
      artifact.files.find(({ path }) => path === 'src/mcp/tool-response.ts')
        ?.content,
    ).toContain("code: 'UPSTREAM_HTTP_ERROR'")
    expect(
      artifact.files.map(({ content }) => content).join('\n'),
    ).not.toContain('defaultDefault')
    expect(paths).not.toContain('.env.example')
    expect(
      paths.some(
        (name) =>
          name.includes('/models/') ||
          [
            'manifest.json',
            'tools.json',
            'runtime-definition.json',
            'compatibility-report.json',
            'stdio.ts',
            'http.ts',
            'http-app.ts',
          ].includes(name),
      ),
    ).toBe(false)
    expect(
      artifact.files
        .filter(({ path }) => path.endsWith('.ts'))
        .some(({ content }) =>
          /\b(?:Op|op|ref_|schema_(?:input|output)_)[a-f0-9]{12,}\b/.test(
            content,
          ),
        ),
    ).toBe(false)
    for (const file of artifact.files.filter(({ path }) =>
      path.endsWith('.ts'),
    ))
      expect(file.content).toBe(
        await format(file.content, prettierOptionsFor(file.path)),
      )
    const repeated = await Effect.runPromise(generateMcp(canonical))
    expect(artifact.archive).toEqual(repeated.archive)
    expect(
      artifact.manifest.files.some((file) => file.path === 'manifest.json'),
    ).toBe(false)
    expect(artifact.runtimeDefinition.tools.map(({ name }) => name)).toEqual([
      'health',
      'getPet',
      'updatePet',
    ])
    const directory = await mkdtemp(
      path.join(tmpdir(), 'specemit-mcp-protocol-'),
    )
    let server: McpServer | undefined
    const client = new Client({ name: 'specemit-tests', version: '1.0.0' })
    try {
      for (const file of artifact.files) {
        const filename = path.join(directory, file.path)
        await mkdir(path.dirname(filename), { recursive: true })
        await writeFile(filename, file.content)
      }
      await symlink(
        path.resolve(import.meta.dirname, '../../../../../../node_modules'),
        path.join(directory, 'node_modules'),
        'dir',
      )
      const requests: {
        /**
         * Url retained by the MCP generation and execution contract.
         */
        url: string

        /**
         * Init retained by the MCP generation and execution contract.
         */
        init: RequestInit | undefined
      }[] = []

      /**
       * Mock fetch for MCP generation and execution.
       * @param url - Request or source URL evaluated under the existing boundary rules.
       * @param init - Request initialization including headers, body and cancellation signal.
       * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
       */
      const mockFetch = async (url: RequestInfo | URL, init?: RequestInit) => {
        requests.push({ url: String(url), init })
        if (String(url).includes('/pets/malformed'))
          return new Response('<html>', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        if (String(url).includes('/pets/moved'))
          return new Response(null, {
            status: 302,
            headers: { Location: 'https://elsewhere.example.test/pets/1' },
          })
        return String(url).endsWith('/health')
          ? new Response(null, { status: 204 })
          : Response.json({ id: 'pet-1', name: null })
      }
      const module = (await import(path.join(directory, 'src/server.ts'))) as {
        /**
         * Build server while retaining the MCP generation and execution conventions.
         * @param runtime - Caller-selected runtime capabilities or options for this execution boundary.
         * @returns The `McpServer` result.
         */
        createServer: (runtime: {
          /**
           * Fetch retained by the MCP generation and execution contract.
           */
          fetch: typeof mockFetch
        }) => McpServer
      }
      const transport = (await import(
        path.join(directory, 'src/utils/transport.ts')
      )) as {
        /**
         * Should use http transport for MCP generation and execution.
         * @param args - Arguments forwarded in their declared order.
         * @returns True when the documented predicate holds; false otherwise.
         */
        shouldUseHttpTransport: (args: string[]) => boolean
      }
      expect(transport.shouldUseHttpTransport([])).toBe(false)
      expect(transport.shouldUseHttpTransport(['--http'])).toBe(true)
      expect(transport.shouldUseHttpTransport(['--other'])).toBe(false)
      server = module.createServer({ fetch: mockFetch })
      const [serverTransport, clientTransport] =
        InMemoryTransport.createLinkedPair()
      await server.connect(serverTransport)
      await client.connect(clientTransport)
      const tools = (await client.listTools()).tools
      expect(tools.map((tool) => tool.name)).toEqual([
        'health',
        'getPet',
        'updatePet',
      ])
      expect(tools[0]?.inputSchema).toMatchObject({ type: 'object' })
      expect(tools[0]?.annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      })
      expect(
        (await client.callTool({ name: 'health', arguments: {} }))
          .structuredContent,
      ).toEqual({ data: null })
      const result = await client.callTool({
        name: 'getPet',
        arguments: {
          petId: 'a/b c',
          include: 'a&b',
          xRequestId: 'request-1',
          session: 'cookie value',
        },
      })
      expect(result.isError).not.toBe(true)
      expect(result.structuredContent).toEqual({
        data: { id: 'pet-1', name: null },
      })
      expect(requests[1]?.url).toBe(
        'https://api.example.test/v1/pets/a%2Fb%20c?include=a%26b',
      )
      expect(new Headers(requests[1]?.init?.headers).get('x-request-id')).toBe(
        'request-1',
      )
      expect(new Headers(requests[1]?.init?.headers).get('cookie')).toBe(
        'session=cookie%20value',
      )
      expect(requests[1]?.init?.redirect).toBe('manual')
      expect(
        (
          await client.callTool({
            name: 'updatePet',
            arguments: {
              petId: 'x',
              revision: 1,
            },
          })
        ).isError,
      ).not.toBe(true)
      expect(requests[2]?.init?.body).toBeUndefined()
      const count = requests.length
      expect(
        (
          await client.callTool({
            name: 'updatePet',
            arguments: {
              petId: 'x',
              revision: 'bad',
            },
          })
        ).isError,
      ).toBe(true)
      expect(requests).toHaveLength(count)
      // The embedded SDK's parse error and an unfollowed redirect keep the
      // error codes tools reported before the SDK had those types.
      for (const [petId, code] of [
        ['malformed', 'API_RESPONSE_INVALID'],
        ['moved', 'UPSTREAM_HTTP_ERROR'],
      ]) {
        const failed = await client.callTool({
          name: 'getPet',
          arguments: { petId },
        })
        expect(failed.isError).toBe(true)
        expect(JSON.stringify(failed.content)).toContain(code)
      }
      expect(requests.at(-1)?.init?.redirect).toBe('manual')
      await expect(
        client.callTool({ name: 'unknown', arguments: {} }),
      ).rejects.toThrow()
    } finally {
      await client.close()
      await server?.close()
      await rm(directory, { recursive: true, force: true })
    }
  }, 240_000)

  test('shared server over stdio and Streamable HTTP', async () => {
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({ content: JSON.stringify(fixture) }),
    )
    const artifact = await Effect.runPromise(
      generateMcp(canonical, {
        transport: 'both',
        includeDockerfile: true,
      }),
    )
    const httpOnly = await Effect.runPromise(
      generateMcp(canonical, { transport: 'streamable-http' }),
    )
    for (const name of ['src/server.ts', 'src/index.ts'])
      expect(httpOnly.files.find((file) => file.path === name)?.content).toBe(
        artifact.files.find((file) => file.path === name)?.content,
      )
    const directory = await mkdtemp(
      path.join(tmpdir(), 'specemit-mcp-transports-'),
    )
    const httpClient = new Client({ name: 'http-tests', version: '1.0.0' })
    let close: (() => Promise<void>) | undefined
    try {
      for (const file of artifact.files) {
        const filename = path.join(directory, file.path)
        await mkdir(path.dirname(filename), { recursive: true })
        await writeFile(filename, file.content)
      }
      await symlink(
        path.resolve(import.meta.dirname, '../../../../../../node_modules'),
        path.join(directory, 'node_modules'),
        'dir',
      )
      // The protocol client runs in a separate Node process, as an external MCP consumer would.
      await writeFile(
        path.join(directory, 'protocol-check.mjs'),
        `
        import { Client } from '@modelcontextprotocol/client';
        import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
        import assert from 'node:assert/strict';
        import { createServer as createHttpServer } from 'node:http';
        let received = 0;
        const upstream = createHttpServer((_req,res) => { received++; res.writeHead(204); res.end(); });
        await new Promise(resolve => upstream.listen(0,'127.0.0.1',resolve));
        const baseUrl = 'http://127.0.0.1:' + upstream.address().port;
        const client = new Client({ name: 'stdio-tests', version: '1.0.0' });
        try {
          await client.connect(new StdioClientTransport({ command: process.argv[2], args: [process.argv[3]], cwd: process.cwd(), env: {...process.env, SPECEMIT_API_BASE_URL: baseUrl} }));
          assert.deepEqual((await client.listTools()).tools.map(tool => tool.name), ['health', 'getPet', 'updatePet']);
          assert.deepEqual((await client.callTool({name:'health', arguments:{}})).structuredContent, {data:null});
          assert.equal((await client.callTool({name:'getPet', arguments:{}})).isError, true);
          assert.equal(received,1);
        } finally { await client.close(); await new Promise(resolve => upstream.close(resolve)); }
      `,
      )
      const protocol = Bun.spawn(
        [
          'node',
          path.join(directory, 'protocol-check.mjs'),
          process.execPath,
          path.join(directory, 'src/index.ts'),
        ],
        { cwd: directory, stdout: 'pipe', stderr: 'pipe' },
      )
      const stderr = await new Response(protocol.stderr).text()
      expect(stderr).toBe('')
      expect(await protocol.exited).toBe(0)
      const { createHttpApp } = (await import(
        path.join(directory, 'src/index.ts')
      )) as {
        /**
         * Build http app while retaining the MCP generation and execution conventions.
         * @param runtime - Caller-selected runtime capabilities or options for this execution boundary.
         * @returns The `{ app: Hono; close: () => Promise<void>; }` result.
         */
        createHttpApp: (runtime: {
          /**
           * Fetch for MCP generation and execution.
           * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
           */
          fetch: () => Promise<Response>
        }) => {
          /**
           * App retained by the MCP generation and execution contract.
           */
          app: Hono

          /**
           * Close for MCP generation and execution.
           * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
           */
          close: () => Promise<void>
        }
      }
      const httpUtilities = (await import(
        path.join(directory, 'src/utils/http.ts')
      )) as {
        /**
         * Test valid bearer token under the MCP generation and execution contract.
         * @param authorization - Authorization supplied to this operation under its declared contract.
         * @param token - Token used to resolve or authorize the current boundary operation.
         * @returns True when the documented predicate holds; false otherwise.
         */
        hasValidBearerToken: (
          authorization: string | undefined,
          token: string | undefined,
        ) => boolean

        /**
         * Http config from environment for MCP generation and execution.
         * @param env - Explicit environment substitutions; values can contain credentials and must not enter logs.
         * @returns The `{ host: string; token?: string; }` result.
         */
        httpConfigFromEnvironment: (
          env: Record<string, string | undefined>,
        ) => {
          /**
           * Host retained by the MCP generation and execution contract.
           */
          host: string

          /**
           * Token retained by the MCP generation and execution contract.
           */
          token?: string
        }

        /**
         * Rebuild a streamed request under a byte limit.
         * @param request - Incoming request whose body is read once.
         * @param limit - Largest accepted body in bytes.
         * @returns The rebuilt request, or null when the body exceeds the limit.
         */
        readLimitedRequest: (
          request: Request,
          limit?: number,
        ) => Promise<Request | null>
      }
      expect(
        httpUtilities.httpConfigFromEnvironment({
          SPECEMIT_MCP_HOST: '0.0.0.0',
        }),
      ).toMatchObject({ host: '0.0.0.0', token: undefined })
      expect(httpUtilities.hasValidBearerToken(undefined, undefined)).toBe(true)
      expect(
        httpUtilities.hasValidBearerToken('Bearer correct', 'correct'),
      ).toBe(true)
      expect(httpUtilities.hasValidBearerToken('Bearer wrong', 'correct')).toBe(
        false,
      )
      /**
       * Build a request whose body arrives in two chunks.
       * @returns A fresh streamed POST request carrying the bytes 0, 255, 1 and 2.
       */
      const chunkedRequest = () =>
        new Request('http://localhost/mcp', {
          method: 'POST',
          body: new ReadableStream<Uint8Array>({
            /**
             * Emit both chunks and close the stream.
             * @param controller - Stream controller receiving the chunks.
             */
            start: (controller) => {
              controller.enqueue(new Uint8Array([0, 255]))
              controller.enqueue(new Uint8Array([1, 2]))
              controller.close()
            },
          }),
        })
      const rebuilt = await httpUtilities.readLimitedRequest(chunkedRequest())
      expect([...new Uint8Array(await rebuilt!.arrayBuffer())]).toEqual([
        0, 255, 1, 2,
      ])
      expect(
        await httpUtilities.readLimitedRequest(chunkedRequest(), 3),
      ).toBeNull()
      const http = createHttpApp({
        /**
         * Fetch for MCP generation and execution.
         * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
         */
        fetch: async () => new Response(null, { status: 204 }),
      })
      close = http.close

      /**
       * Fetch app for MCP generation and execution.
       * @param url - Request or source URL evaluated under the existing boundary rules.
       * @param init - Request initialization including headers, body and cancellation signal.
       * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
       */
      const fetchApp = async (
        url: RequestInfo | URL,
        init?: RequestInit,
      ): Promise<Response> => {
        const request = new Request(url, init)
        request.headers.set('host', 'localhost')
        return http.app.fetch(request)
      }
      await httpClient.connect(
        new StreamableHTTPClientTransport(new URL('http://localhost/mcp'), {
          fetch: fetchApp,
        }),
      )
      expect(
        (await httpClient.listTools()).tools.map((tool) => tool.name),
      ).toEqual(['health', 'getPet', 'updatePet'])
      expect(
        (await httpClient.callTool({ name: 'health', arguments: {} }))
          .structuredContent,
      ).toEqual({ data: null })
      expect((await http.app.request('http://localhost/health')).status).toBe(
        200,
      )
      expect(
        (
          await http.app.request('http://localhost/mcp', {
            headers: { host: 'evil.test' },
          })
        ).status,
      ).toBe(403)
      expect(
        (
          await http.app.request('http://localhost/mcp', {
            headers: { host: 'localhost', origin: 'https://evil.test' },
          })
        ).status,
      ).toBe(403)
      expect(
        (
          await http.app.request('http://localhost/mcp', {
            method: 'POST',
            headers: { host: 'localhost', 'content-length': '1' },
            body: 'x'.repeat(10 * 1024 * 1024 + 1),
          })
        ).status,
      ).toBe(413)
      expect(artifact.files.some((file) => file.path === 'Dockerfile')).toBe(
        true,
      )
    } finally {
      await httpClient.close()
      await close?.()
      await rm(directory, { recursive: true, force: true })
    }
  }, 240_000)
})

test('tool metadata only accepts generated SDK operation keys', async () => {
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({ content: JSON.stringify(fixture) }),
  )
  const artifact = await Effect.runPromise(generateMcp(canonical))

  /**
   * Files for MCP generation and execution.
   */
  const files = artifact.files.map((file) =>
    file.path === 'src/sdk/resources/pets/pets.tools.ts'
      ? {
          ...file,
          content: file.content.replace(
            'static readonly tools = {',
            'static readonly tools = { removeEverything: {},',
          ),
        }
      : file,
  )
  await expect(verifyMcpFiles(files)).rejects.toMatchObject({
    code: 'MCP_TYPECHECK_FAILED',
  })
})

test('opaque and colliding operation IDs become readable public names', async () => {
  const source = {
    openapi: '3.1.0',
    info: { title: 'Readable names', version: '1.0.0' },
    servers: [{ url: 'https://api.example.test' }],
    paths: {
      '/widgets': {
        get: {
          operationId: '08c40b8409e879b9',
          tags: ['widgets'],
          responses: { '204': { description: 'Done' } },
        },
        post: {
          operationId: 'cdeab92229c43357',
          tags: ['widgets'],
          responses: { '204': { description: 'Done' } },
        },
      },
    },
  }
  const artifact = await Effect.runPromise(
    generateMcp(
      await Effect.runPromise(
        canonicalizeSpecification({ content: JSON.stringify(source) }),
      ),
    ),
  )
  expect(artifact.runtimeDefinition.tools.map(({ name }) => name)).toEqual([
    'widgets',
    'widgets2',
  ])
  const generated = artifact.files
    .filter(({ path }) => path.endsWith('.ts'))
    .map(({ content }) => content)
    .join('\n')
  expect(generated).toContain('WidgetsResponse')
  expect(generated).toContain('Widgets2Response')
  expect(generated).not.toMatch(/[a-f0-9]{16}(?:Handler|Params|Response)/i)
})

test('inline object schemas preserve wire property names', async () => {
  const source = {
    openapi: '3.1.0',
    info: { title: 'Wire names', version: '1.0.0' },
    servers: [{ url: 'https://api.example.test' }],
    paths: {
      '/things': {
        post: {
          operationId: 'createThing',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    'foo-bar': { type: 'string' },
                    default: { type: 'string' },
                  },
                  required: ['foo-bar', 'default'],
                },
              },
            },
          },
          responses: { '204': { description: 'Done' } },
        },
      },
    },
  }
  const artifact = await Effect.runPromise(
    generateMcp(
      await Effect.runPromise(
        canonicalizeSpecification({ content: JSON.stringify(source) }),
      ),
    ),
  )
  const schemas = artifact.files.find(({ path }) =>
    path.endsWith('/things.schemas.ts'),
  )?.content
  expect(schemas).toContain("'foo-bar': z.string()")
  expect(schemas).toContain('default: z.string()')
  expect(schemas).not.toContain('"\'foo-bar\'"')
})

test('resource tool identifiers remain unique across namespaces', async () => {
  const response = { '204': { description: 'Done' } }
  const source = {
    openapi: '3.1.0',
    info: { title: 'Resource names', version: '1.0.0' },
    servers: [{ url: 'https://api.example.test' }],
    paths: {
      '/one/items': {
        get: {
          operationId: 'listOneItems',
          tags: ['Items'],
          responses: response,
        },
      },
      '/two/items': {
        get: {
          operationId: 'listTwoItems',
          tags: ['Items'],
          responses: response,
        },
      },
    },
  }
  const artifact = await Effect.runPromise(
    generateMcp(
      await Effect.runPromise(
        canonicalizeSpecification({ content: JSON.stringify(source) }),
      ),
    ),
  )
  const server = artifact.files.find(
    ({ path }) => path === 'src/server.ts',
  )?.content
  expect(server).toContain('import { ItemsTools }')
  expect(server).toContain('import { Items2Tools }')
})

test('downloaded MCP credentials remain scoped to each operation', async () => {
  const response = { '204': { description: 'Done' } }
  const source = {
    openapi: '3.1.0',
    info: { title: 'Operation auth', version: '1.0.0' },
    servers: [{ url: 'https://api.example.test' }],
    components: {
      securitySchemes: {
        basic: { type: 'http', scheme: 'basic' },
        bearer: { type: 'http', scheme: 'bearer' },
      },
    },
    paths: {
      '/users/public': {
        get: {
          operationId: 'publicUsers',
          tags: ['Users'],
          security: [],
          responses: response,
        },
      },
      '/users/private': {
        get: {
          operationId: 'privateUsers',
          tags: ['Users'],
          security: [{ bearer: [] }],
          responses: response,
        },
      },
      '/users/admin': {
        get: {
          operationId: 'adminUsers',
          tags: ['Users'],
          security: [{ basic: [] }],
          responses: response,
        },
      },
    },
  }
  const artifact = await Effect.runPromise(
    generateMcp(
      await Effect.runPromise(
        canonicalizeSpecification({ content: JSON.stringify(source) }),
      ),
    ),
  )
  const server = artifact.files.find(
    ({ path }) => path === 'src/server.ts',
  )!.content
  expect(server.match(/new UsersTools\(sdk\.client\)/g)).toHaveLength(3)
  expect(server).toMatch(
    /const \w*PublicUsersTools = new UsersTools\(sdk\.client\);\n\s+\w+\.registerTools\(server, \['publicUsers'\]\)/,
  )
  expect(server).toMatch(
    /const \w*PrivateUsersTools = new UsersTools\(sdk\.client\)[\s\S]*?Bearer[\s\S]*?registerTools\(server, \['privateUsers'\]\)/,
  )
  expect(server).toMatch(
    /const \w*AdminUsersTools = new UsersTools\(sdk\.client\)[\s\S]*?Basic[\s\S]*?registerTools\(server, \['adminUsers'\]\)/,
  )
})

test('the Petstore contract generates readable pet, store, and user domains', async () => {
  const content = await Bun.file(
    path.resolve(import.meta.dirname, '../../../../fixtures/petstore-v3.json'),
  ).text()
  const artifact = await Effect.runPromise(
    generateMcp(
      await Effect.runPromise(canonicalizeSpecification({ content })),
    ),
  )

  /**
   * Paths for MCP generation and execution.
   */
  const paths = artifact.files.map(({ path }) => path)
  expect(paths).toContain('src/sdk/resources/pet/pet.types.ts')
  expect(paths).toContain('src/sdk/resources/store/store.types.ts')
  expect(paths).toContain('src/sdk/resources/user/user.types.ts')
  expect(paths).not.toContain('src/sdk/shared.types.ts')
  expect(
    artifact.files.find(
      ({ path }) => path === 'src/sdk/resources/pet/pet.types.ts',
    )?.content,
  ).toContain('export type UpdatePetWithFormInput')
  expect(
    artifact.files.find(
      ({ path }) => path === 'src/sdk/resources/pet/pet.tools.ts',
    )?.content,
  ).toContain('updatePetWithForm:')
  expect(
    artifact.files.find(
      ({ path }) => path === 'src/sdk/resources/pet/pet.types.ts',
    )?.content,
  ).toContain('export type Pet =')
  const petSchemas = artifact.files.find(
    ({ path }) => path === 'src/sdk/resources/pet/pet.schemas.ts',
  )?.content
  const petTypes = artifact.files.find(
    ({ path }) => path === 'src/sdk/resources/pet/pet.types.ts',
  )?.content
  const resource = artifact.files.find(
    ({ path }) => path === 'src/sdk/resources/resource.ts',
  )?.content
  const client = artifact.files.find(
    ({ path }) => path === 'src/sdk/client.ts',
  )?.content
  const sdkIndex = artifact.files.find(
    ({ path }) => path === 'src/sdk/index.ts',
  )?.content
  expect(petSchemas).toContain(');\n\nexport const PetOutputSchema')
  expect(petTypes).toContain('};\n\nexport type Tag')
  expect(resource).toContain(
    '};\n\n/** Shared transport controls inherited by every generated API resource. */',
  )
  expect(client).toContain(
    '};\n\n/** Configurable HTTP client shared by all generated resources. */',
  )
  expect(sdkIndex).toContain('}\n\nexport default SdkClient;')
  const petResource = artifact.files.find(
    ({ path }) => path === 'src/sdk/resources/pet/pet.ts',
  )?.content
  expect(petResource).toContain("this.post('/pet', {")
  expect(petResource).not.toContain('<unknown>')
  expect(petResource).toContain(
    "return this.validateResponse(\n      'addPet',\n      petSchemas.addPet.output,\n      response,\n      options.validateResponses,\n    );",
  )
  for (const transport of [resource, client]) {
    expect(transport).toContain('put<T = unknown>')
    expect(transport).toContain('fetch<T = unknown>')
  }
  expect(petResource).not.toContain('https://petstore3.swagger.io/api/v3')
  expect(petResource).not.toContain('const security =')
  expect(
    artifact.files
      .filter(({ path }) => path.endsWith('.ts'))
      .map(({ content }) => content)
      .join('\n'),
  ).not.toMatch(/\b(?:Op|op|ref_|schema_(?:input|output)_)[a-f0-9]{12,}\b/)
})

test('types shared by multiple domains are emitted once', async () => {
  const petResponse = {
    description: 'Pet',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/Pet' },
      },
    },
  }
  const source = {
    openapi: '3.1.0',
    info: { title: 'Shared types', version: '1.0.0' },
    servers: [{ url: 'https://api.example.test' }],
    paths: {
      '/pets': {
        get: {
          operationId: 'listPets',
          tags: ['pet'],
          responses: { '200': petResponse },
        },
      },
      '/store/featured': {
        get: {
          operationId: 'getFeaturedPet',
          tags: ['store'],
          responses: { '200': petResponse },
        },
      },
    },
    components: {
      schemas: {
        Pet: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string' },
            status: { $ref: '#/components/schemas/PetStatus' },
          },
        },
        PetStatus: { type: 'string', enum: ['available', 'sold'] },
      },
    },
  }
  const artifact = await Effect.runPromise(
    generateMcp(
      await Effect.runPromise(
        canonicalizeSpecification({ content: JSON.stringify(source) }),
      ),
    ),
  )
  expect(
    artifact.files.find(({ path }) => path === 'src/sdk/shared.types.ts')
      ?.content,
  ).toContain('export type Pet')
  expect(
    artifact.files.find(({ path }) => path === 'src/sdk/shared.types.ts')
      ?.content,
  ).toContain('PetStatus')
  const sharedSchemas = artifact.files.find(
    ({ path }) => path === 'src/sdk/shared.schemas.ts',
  )?.content
  expect(sharedSchemas).toContain('PetInputSchema')
  expect(sharedSchemas).toContain('PetOutputSchema')
  expect(sharedSchemas).toContain('PetStatusInputSchema')
  for (const path of [
    'src/sdk/resources/pets/pets.types.ts',
    'src/sdk/resources/store/store.types.ts',
  ]) {
    const content = artifact.files.find((file) => file.path === path)?.content
    expect(content).toContain("from '../../shared.types.js'")
    expect(content).not.toContain('export type Pet =')
  }
  for (const path of [
    'src/sdk/resources/pets/pets.schemas.ts',
    'src/sdk/resources/store/store.schemas.ts',
  ]) {
    const content = artifact.files.find((file) => file.path === path)?.content
    expect(content).toContain("from '../../shared.schemas.js'")
    expect(content).not.toContain('const PetInputSchema')
    expect(content).not.toContain('const PetOutputSchema')
  }
})

test('declarative runtime definition exposes the same hosted tools and calls', async () => {
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({ content: JSON.stringify(fixture) }),
  )
  const artifact = await Effect.runPromise(generateMcp(canonical))
  const definition = mcpRuntimeDefinitionSchema.parse(
    artifact.runtimeDefinition,
  )
  const requests: string[] = []
  let fail = false
  const server = createRuntimeMcpServer(definition, {
    /**
     * Fetch for MCP generation and execution.
     * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
     * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
     */
    fetch: async (input) => {
      requests.push(String(input))
      if (fail) return new Response(null, { status: 503 })
      return Response.json({ id: 'pet-1', name: null })
    },
  })
  const client = new Client({ name: 'hosted-runtime-test', version: '1.0.0' })
  const [serverTransport, clientTransport] =
    InMemoryTransport.createLinkedPair()
  try {
    await server.connect(serverTransport)
    await client.connect(clientTransport)
    expect((await client.listTools()).tools.map(({ name }) => name)).toEqual([
      'health',
      'getPet',
      'updatePet',
    ])
    expect(
      (
        await client.callTool({
          name: 'getPet',
          arguments: { petId: 'one' },
        })
      ).structuredContent,
    ).toEqual({ data: { id: 'pet-1', name: null } })
    expect(requests[0]).toBe('https://api.example.test/v1/pets/one')
    fail = true
    const failure = await client.callTool({
      name: 'getPet',
      arguments: { petId: 'one' },
    })

    /**
     * Content for MCP generation and execution.
     */
    const content = failure.content.find((item) => item.type === 'text')
    expect(failure.isError).toBe(true)
    expect(JSON.parse(content?.text ?? '{}').error.code).toBe(
      'UPSTREAM_HTTP_ERROR',
    )
  } finally {
    await client.close()
    await server.close()
  }
}, 120_000)

test('resource credentials, protected arguments and upstream failures', async () => {
  const fixture = await Bun.file(
    path.resolve(
      import.meta.dirname,
      '../../../../fixtures/artifact-workflows/authentication.json',
    ),
  ).text()
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({ content: fixture }),
  )
  const artifact = await Effect.runPromise(
    generateMcp(canonical, { timeoutMs: 100 }),
  )
  const directory = await mkdtemp(path.join(tmpdir(), 'specemit-mcp-auth-'))
  const client = new Client({ name: 'auth-tests', version: '1.0.0' })
  let server: McpServer | undefined
  try {
    for (const file of artifact.files) {
      const filename = path.join(directory, file.path)
      await mkdir(path.dirname(filename), { recursive: true })
      await writeFile(filename, file.content)
    }
    await symlink(
      path.resolve(import.meta.dirname, '../../../../../../node_modules'),
      path.join(directory, 'node_modules'),
      'dir',
    )
    const env: Record<string, string> = {}
    const credentials = {
      bearer: ['bearer-secret'],
      headerKey: ['header-secret'],
      queryKey: ['query-secret'],
      basic: ['user', 'password'],
    }
    for (const mapping of artifact.authentication)
      mapping.environment.forEach((name, index) => {
        env[name] =
          credentials[mapping.scheme as keyof typeof credentials][index]!
      })
    const operationServerVariable = Object.entries(
      artifact.runtimeDefinition.serverEnvironment,
    ).find(([key]) => key.includes('{region}.example.test'))?.[1]
    if (operationServerVariable) env[operationServerVariable] = 'alternate'
    expect(JSON.stringify(artifact)).not.toContain('bearer-secret')
    const requests: {
      /**
       * Url retained by the MCP generation and execution contract.
       */
      url: URL

      /**
       * Headers retained by the MCP generation and execution contract.
       */
      headers: Headers
    }[] = []
    let failure:
      | 'redirect'
      | 'malformed'
      | 'wrong-shape'
      | 'timeout'
      | undefined

    /**
     * Fetch for MCP generation and execution.
     * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
     * @param init - Request initialization including headers, body and cancellation signal.
     * @returns A Promise resolving to `Response`; rejections retain the boundary's error translation.
     */
    const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input))
      requests.push({ url, headers: new Headers(init?.headers) })
      if (failure === 'redirect')
        return new Response(null, {
          status: 302,
          headers: { location: 'https://other.example.test' },
        })
      if (failure === 'malformed')
        return new Response('{oops', {
          headers: { 'content-type': 'application/json' },
        })
      if (failure === 'wrong-shape') return Response.json({ unexpected: true })
      if (failure === 'timeout')
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            'abort',
            () => reject(init.signal?.reason),
            { once: true },
          )
        })
      return url.pathname.endsWith('/and')
        ? Response.json(7)
        : url.pathname.endsWith('/bearer')
          ? Response.json(['pet'])
          : new Response(null, { status: 204 })
    }
    const module = (await import(path.join(directory, 'src/server.ts'))) as {
      /**
       * Config from environment for MCP generation and execution.
       * @param env - Explicit environment substitutions; values can contain credentials and must not enter logs.
       * @returns The `Record<string, unknown>` result.
       */
      configFromEnvironment: (env: typeof env) => Record<string, unknown>

      /**
       * Build server while retaining the MCP generation and execution conventions.
       * @param config - Resolved generator options, including callbacks and naming behavior.
       * @param env - Explicit environment substitutions; values can contain credentials and must not enter logs.
       * @returns The `McpServer` result.
       */
      createServer: (
        config: Record<string, unknown>,
        env: typeof env,
      ) => McpServer
    }
    server = module.createServer(
      {
        ...module.configFromEnvironment(env),
        fetch,
      },
      env,
    )
    const [a, b] = InMemoryTransport.createLinkedPair()
    await server.connect(a)
    await client.connect(b)
    expect(
      (await client.callTool({ name: 'andKeys', arguments: {} }))
        .structuredContent,
    ).toEqual({ data: 7 })
    expect(requests[0]?.url.searchParams.get('api_key')).toBe('query-secret')
    expect(requests[0]?.headers.get('x-api-key')).toBe('header-secret')
    expect(requests[0]?.headers.has('authorization')).toBe(false)
    expect(
      (
        await client.callTool({
          name: 'andKeys',
          arguments: { apiKey: 'override' },
        })
      ).isError,
    ).toBe(true)
    expect(requests).toHaveLength(1)
    await client.callTool({
      name: 'anonymous',
      arguments: { apiKey: 'public-filter' },
    })
    expect(requests[1]?.url.searchParams.get('api_key')).toBe('public-filter')
    expect(requests[1]!.headers.has('authorization')).toBe(false)
    expect(requests[1]!.headers.has('x-api-key')).toBe(false)
    await client.callTool({ name: 'basicAuth', arguments: {} })
    expect(requests[2]?.headers.get('authorization')).toBe(
      `Basic ${Buffer.from('user:password').toString('base64')}`,
    )
    expect(
      (await client.callTool({ name: 'bearerAuth', arguments: {} }))
        .structuredContent,
    ).toEqual({ data: ['pet'] })
    expect(requests[3]?.url.host).toBe('alternate.example.test')
    expect(requests[3]?.headers.get('authorization')).toBe(
      'Bearer bearer-secret',
    )
    await client.callTool({ name: 'optionalAuth', arguments: {} })
    expect(requests[4]?.headers.get('authorization')).toBe(
      'Bearer bearer-secret',
    )
    for (const mode of [
      'redirect',
      'malformed',
      'wrong-shape',
      'timeout',
    ] as const) {
      failure = mode
      const result = await client.callTool({
        name: 'andKeys',
        arguments: {},
      })
      expect(result.isError).toBe(true)
      expect(JSON.stringify(result)).not.toContain('secret')

      /**
       * Text for MCP generation and execution.
       */
      const text = result.content.find((content) => content.type === 'text')
      expect(JSON.parse(text?.text ?? '{}').error.code).toBe(
        {
          redirect: 'UPSTREAM_HTTP_ERROR',
          malformed: 'API_RESPONSE_INVALID',
          'wrong-shape': 'API_RESPONSE_INVALID',
          timeout: 'REQUEST_TIMED_OUT',
        }[mode],
      )
    }
    expect(requests).toHaveLength(9)
  } finally {
    await client.close()
    await server?.close()
    await rm(directory, { recursive: true, force: true })
  }
}, 120_000)

test('JSON, form, multipart, binary and styled parameters reach the HTTP boundary intact', async () => {
  const wire = await Bun.file(
    path.resolve(
      import.meta.dirname,
      '../../../../fixtures/artifact-workflows/serialization.json',
    ),
  ).text()
  const artifact = await Effect.runPromise(
    generateMcp(
      await Effect.runPromise(canonicalizeSpecification({ content: wire })),
    ),
  )
  const directory = await mkdtemp(path.join(tmpdir(), 'specemit-mcp-wire-'))
  const client = new Client({ name: 'wire-tests', version: '1.0.0' })
  let server: McpServer | undefined
  const received: {
    /**
     * Url retained by the MCP generation and execution contract.
     */
    url: string

    /**
     * Init retained by the MCP generation and execution contract.
     */
    init: RequestInit
  }[] = []
  try {
    for (const file of artifact.files) {
      const filename = path.join(directory, file.path)
      await mkdir(path.dirname(filename), { recursive: true })
      await writeFile(filename, file.content)
    }
    await symlink(
      path.resolve(import.meta.dirname, '../../../../../../node_modules'),
      path.join(directory, 'node_modules'),
      'dir',
    )
    const module = (await import(path.join(directory, 'src/server.ts'))) as {
      /**
       * Build server while retaining the MCP generation and execution conventions.
       * @param runtime - Caller-selected runtime capabilities or options for this execution boundary.
       * @returns The `McpServer` result.
       */
      createServer: (runtime: {
        /**
         * Fetch retained by the MCP generation and execution contract.
         */
        fetch: typeof fetch
      }) => McpServer
    }
    server = module.createServer({
      fetch: (async (url: RequestInfo | URL, init?: RequestInit) => {
        received.push({ url: String(url), init: init ?? {} })
        return new Response(null, { status: 204 })
      }) as typeof fetch,
    })
    const [a, b] = InMemoryTransport.createLinkedPair()
    await server.connect(a)
    await client.connect(b)

    /**
     * Invoke for MCP generation and execution.
     * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
     * @param args - Arguments forwarded in their declared order.
     * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
     */
    const invoke = async (name: string, args: Record<string, unknown>) => {
      expect(
        (await client.callTool({ name, arguments: args })).isError,
      ).not.toBe(true)
    }
    await invoke('jsonBody', { body: { active: false } })
    expect(received.at(-1)?.init.body).toBe('{"active":false}')
    await invoke('formBody', { body: { tags: ['a b', 'c&d'] } })
    expect(String(received.at(-1)?.init.body)).toBe('tags=a+b&tags=c%26d')
    const file = {
      base64: 'aGVsbG8=',
      filename: 'hello.txt',
      contentType: 'text/plain',
    }
    await invoke('uploadBody', {
      body: {
        file,
        title: 'Test file',
        metadata: { base64: 'ordinary-json-value' },
      },
    })
    const form = received.at(-1)?.init.body as FormData
    expect(form.get('title')).toBe('Test file')
    expect(await (form.get('file') as Blob).text()).toBe('hello')
    expect(form.get('metadata')).toBe('{"base64":"ordinary-json-value"}')
    expect(new Headers(received.at(-1)?.init.headers).has('content-type')).toBe(
      false,
    )
    await invoke('binaryBody', { body: file })
    expect(
      new TextDecoder().decode(received.at(-1)?.init.body as Uint8Array),
    ).toBe('hello')
    await invoke('serialize', {
      coordinates: { x: 1, y: 2 },
      filter: { name: 'a&b' },
      ids: ['x', 'y'],
    })
    expect(received.at(-1)?.url).toBe(
      'https://fixture.example.test/serialize/;x=1;y=2?filter%5Bname%5D=a%26b&ids=x%7Cy',
    )
    const count = received.length
    expect(
      (
        await client.callTool({
          name: 'uploadBody',
          arguments: { body: { file: { filename: '/etc/passwd' } } },
        })
      ).isError,
    ).toBe(true)
    expect(received).toHaveLength(count)
  } finally {
    await client.close()
    await server?.close()
    await rm(directory, { recursive: true, force: true })
  }
}, 120_000)

test('unsupported binary bodies are blocking and missing output schemas are diagnosed', async () => {
  for (const [media, schema] of [
    [
      'application/json',
      {
        type: 'object',
        properties: { file: { type: 'string', format: 'binary' } },
      },
    ],
    [
      'multipart/form-data',
      {
        type: 'object',
        properties: {
          nested: {
            type: 'object',
            properties: { file: { type: 'string', format: 'binary' } },
          },
        },
      },
    ],
    ['application/octet-stream', { type: 'string' }],
    ['text/plain', { type: 'object' }],
  ] as const) {
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({
        content: JSON.stringify({
          openapi: '3.1.0',
          info: { title: 'Unsupported body fixture', version: '1' },
          paths: {
            '/upload': {
              post: {
                operationId: 'upload',
                requestBody: { content: { [media]: { schema } } },
                responses: { '204': { description: 'Done' } },
              },
            },
          },
        }),
      }),
    )
    await expect(
      Effect.runPromise(generateMcp(canonical)),
    ).rejects.toMatchObject({ code: 'MCP_BODY_SHAPE_UNSUPPORTED' })
  }
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({
      content: JSON.stringify({
        openapi: '3.1.0',
        info: { title: 'Unknown response fixture', version: '1' },
        paths: {
          '/value': {
            get: {
              operationId: 'value',
              responses: {
                '200': {
                  description: 'Undeclared shape',
                  content: { 'application/json': {} },
                },
              },
            },
          },
        },
      }),
    }),
  )
  const artifact = await Effect.runPromise(generateMcp(canonical))
  expect(
    artifact.diagnostics.some(
      (item) => item.code === 'MCP_OUTPUT_SCHEMA_UNAVAILABLE',
    ),
  ).toBe(true)
})

test('normalizes media type parameters for MCP response selection', async () => {
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({
      content: JSON.stringify({
        openapi: '3.1.0',
        info: { title: 'Media type parameters', version: '1' },
        paths: {
          '/value': {
            get: {
              operationId: 'value',
              responses: {
                '200': {
                  description: 'OK',
                  content: {
                    'application/json; charset=utf-8': {
                      schema: { type: 'object' },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    }),
  )
  const artifact = await Effect.runPromise(generateMcp(canonical))
  expect(
    artifact.runtimeDefinition.tools[0]?.operation.responseMediaTypes,
  ).toEqual(['application/json'])
})

test('runtime MCP schemas accept nullable OpenAPI properties without a type', async () => {
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({
      content: JSON.stringify({
        openapi: '3.0.3',
        info: { title: 'Nullable runtime', version: '1' },
        paths: {
          '/value': {
            get: {
              operationId: 'value',
              responses: {
                '200': {
                  description: 'OK',
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        properties: { value: { nullable: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    }),
  )
  const artifact = await Effect.runPromise(generateMcp(canonical))
  const server = createRuntimeMcpServer(artifact.runtimeDefinition, {
    env: { SPECEMIT_API_BASE_URL: 'http://127.0.0.1:1' },
  })
  await server.close()
})
