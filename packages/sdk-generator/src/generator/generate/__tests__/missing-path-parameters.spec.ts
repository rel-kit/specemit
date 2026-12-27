import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

import {
  createClient,
  createDocumentationSourceOperationIndex,
  createRenderedDocsPreview,
  createUploadPreviewArtifacts,
} from '../../..'

/**
 * Build rendered docs output while retaining the SDK generation conventions.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
const generateRenderedDocsOutput = async (input: Record<string, unknown>) => {
  const outputPath = await mkdtemp(
    path.join(os.tmpdir(), 'specemit-missing-path-params-'),
  )

  try {
    const [client] = await createClient({
      client: 'fetch',
      includeTests: false,
      input,
      output: {
        format: false,
        lint: false,
        path: outputPath,
      },
      outputLanguage: 'typescript',
      package: {
        name: '@demo/missing-path-params-sdk',
        private: true,
      },
      services: {
        asClass: false,
        export: true,
        operationId: true,
      },
    })

    if (!client?.generatedArtifacts) {
      throw new Error('Expected SDK generator to collect artifacts')
    }

    const artifacts = createUploadPreviewArtifacts({
      artifacts: client.generatedArtifacts,
      sourceOperationIdsByPath: createDocumentationSourceOperationIndex(
        input,
        client,
      ),
    })

    return {
      client,
      preview: createRenderedDocsPreview({
        artifacts,
        openApi: input,
      }),
    }
  } finally {
    await rm(outputPath, { force: true, recursive: true })
  }
}

/**
 * Missing path placeholder open api used by SDK generation.
 */
const missingPathPlaceholderOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'Missing Path Placeholder API',
    version: '1.0.0',
  },
  paths: {
    '/api/warehouse-transfer-requests/{requestId}/approve': {
      post: {
        tags: ['Warehouse Transfers'],
        summary: 'Approve warehouse transfer request by old employer.',
        operationId: 'approve',
        responses: {
          '200': {
            description: 'OK',
          },
        },
      },
    },
  },
} satisfies Record<string, unknown>

/**
 * Edge case open api used by SDK generation.
 */
const edgeCaseOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'Parameter Edge API',
    version: '1.0.0',
  },
  paths: {
    '/items': {
      get: {
        tags: ['Items'],
        summary: 'List items',
        operationId: 'listItems',
        parameters: [
          {
            in: 'query',
            name: 'status',
            required: false,
            schema: {
              type: 'string',
            },
            example: 'active',
          },
          {
            in: 'query',
            name: 'page',
            required: false,
            schema: {
              type: 'integer',
            },
            example: 2,
          },
        ],
        responses: {
          '200': {
            description: 'OK',
          },
        },
      },
    },
    '/items/{itemId}/search': {
      get: {
        tags: ['Items'],
        summary: 'Search item',
        operationId: 'searchItem',
        parameters: [
          {
            in: 'query',
            name: 'expand',
            required: false,
            schema: {
              type: 'boolean',
            },
            example: true,
          },
        ],
        responses: {
          '200': {
            description: 'OK',
          },
        },
      },
    },
    '/items/{declaredId}': {
      get: {
        tags: ['Items'],
        summary: 'Get declared item',
        operationId: 'getDeclaredItem',
        parameters: [
          {
            in: 'path',
            name: 'declaredId',
            required: true,
            schema: {
              type: 'integer',
            },
            example: 42,
          },
        ],
        responses: {
          '200': {
            description: 'OK',
          },
        },
      },
    },
    '/parents/{parentId}/children/{parentId}': {
      get: {
        tags: ['Items'],
        summary: 'Get repeated child',
        operationId: 'getRepeatedChild',
        responses: {
          '200': {
            description: 'OK',
          },
        },
      },
    },
  },
} satisfies Record<string, unknown>

/**
 * Edge case swagger used by SDK generation.
 */
const edgeCaseSwagger = {
  swagger: '2.0',
  info: {
    title: 'Swagger Parameter Edge API',
    version: '1.0.0',
  },
  paths: {
    '/legacy/{legacyId}': {
      get: {
        tags: ['Legacy'],
        summary: 'Get legacy item',
        operationId: 'getLegacyItem',
        responses: {
          '200': {
            description: 'OK',
          },
        },
      },
    },
  },
} satisfies Record<string, unknown>

describe('missing path parameter recovery', () => {
  it('infers missing path placeholders for parsed SDK and rendered docs examples', async () => {
    const { client, preview } = await generateRenderedDocsOutput(
      missingPathPlaceholderOpenApi,
    )

    /**
     * Operation for SDK generation.
     */
    const operation = client.services
      .flatMap((service) => service.operations)
      .find(
        (candidate) =>
          candidate.path ===
          '/api/warehouse-transfer-requests/{requestId}/approve',
      )

    /**
     * Page for SDK generation.
     */
    const page = preview.pages.find(
      (candidate) =>
        candidate.title ===
        'Approve warehouse transfer request by old employer.',
    )

    expect(
      operation?.parametersPath.map((parameter) => parameter.name),
    ).toEqual(['requestId'])
    expect(page?.content).toMatchObject({
      parameterGroups: {
        required: [
          expect.objectContaining({
            in: 'path',
            name: 'requestId',
            required: true,
          }),
        ],
      },
      parameters: [
        expect.objectContaining({
          in: 'path',
          name: 'requestId',
          required: true,
        }),
      ],
      sdkUsage: [
        "const result = await sdk.api.warehouseTransfers.approve('requestId_example');",
      ],
    })
  }, 240_000)

  it('renders one or many declared query params as one query object', async () => {
    const { client, preview } =
      await generateRenderedDocsOutput(edgeCaseOpenApi)

    /**
     * Operation for SDK generation.
     */
    const operation = client.services
      .flatMap((service) => service.operations)
      .find((candidate) => candidate.name === 'listItems')

    /**
     * Page for SDK generation.
     */
    const page = preview.pages.find(
      (candidate) => candidate.operationId === 'listItems',
    )

    expect(
      operation?.parametersQuery.map((parameter) => parameter.name),
    ).toEqual(['status', 'page'])
    expect(page?.content).toMatchObject({
      sdkUsage: [
        "const result = await sdk.items.listItems({ status: 'active', page: 2 });",
      ],
    })
  })

  it('renders path args before declared query objects', async () => {
    const { client, preview } =
      await generateRenderedDocsOutput(edgeCaseOpenApi)

    /**
     * Operation for SDK generation.
     */
    const operation = client.services
      .flatMap((service) => service.operations)
      .find((candidate) => candidate.name === 'searchItem')

    /**
     * Page for SDK generation.
     */
    const page = preview.pages.find(
      (candidate) => candidate.operationId === 'searchItem',
    )

    expect(
      operation?.parametersPath.map((parameter) => parameter.name),
    ).toEqual(['itemId'])
    expect(page?.content).toMatchObject({
      sdkUsage: [
        "const result = await sdk.items.searchItem('itemId_example', { expand: true });",
      ],
    })
  })

  it('keeps explicit path parameters and only infers repeated placeholders once', async () => {
    const { client, preview } =
      await generateRenderedDocsOutput(edgeCaseOpenApi)

    /**
     * Operations for SDK generation.
     */
    const operations = client.services.flatMap((service) => service.operations)

    /**
     * Declared operation for SDK generation.
     */
    const declaredOperation = operations.find(
      (candidate) => candidate.name === 'getDeclaredItem',
    )

    /**
     * Repeated operation for SDK generation.
     */
    const repeatedOperation = operations.find(
      (candidate) => candidate.name === 'getRepeatedChild',
    )

    /**
     * Declared page for SDK generation.
     */
    const declaredPage = preview.pages.find(
      (candidate) => candidate.operationId === 'getDeclaredItem',
    )

    expect(declaredOperation?.parametersPath).toHaveLength(1)
    expect(declaredOperation?.parametersPath[0]).toMatchObject({
      base: 'number',
      name: 'declaredId',
    })
    expect(declaredPage?.content).toMatchObject({
      sdkUsage: ['const result = await sdk.items.getDeclaredItem(42);'],
    })
    expect(
      repeatedOperation?.parametersPath.map((parameter) => parameter.name),
    ).toEqual(['parentId'])
  })

  it('infers missing path placeholders for Swagger v2 parsed SDK output', async () => {
    const { client, preview } =
      await generateRenderedDocsOutput(edgeCaseSwagger)

    /**
     * Operation for SDK generation.
     */
    const operation = client.services
      .flatMap((service) => service.operations)
      .find((candidate) => candidate.name === 'getLegacyItem')

    /**
     * Page for SDK generation.
     */
    const page = preview.pages.find(
      (candidate) => candidate.operationId === 'getLegacyItem',
    )

    expect(
      operation?.parametersPath.map((parameter) => parameter.name),
    ).toEqual(['legacyId'])
    expect(page?.content).toMatchObject({
      sdkUsage: [
        "const result = await sdk.legacy.getLegacyItem('legacyId_example');",
      ],
    })
  })
})
