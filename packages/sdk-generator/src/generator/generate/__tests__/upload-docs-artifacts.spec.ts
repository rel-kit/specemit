import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

import { createClient } from '../../..'
import { createUploadPreviewArtifacts } from '../artifacts'
import { createDocumentationSourceOperationIndex } from '../docs'

/**
 * Package root used by SDK generation.
 */
const packageRoot = path.resolve(import.meta.dir, '..', '..', '..', '..')

/**
 * Fixture path used by SDK generation.
 */
const fixturePath = path.resolve(
  packageRoot,
  'fixtures/upload-docs-demo-v3.json',
)

/**
 * Read fixture document for SDK generation.
 * @returns A Promise resolving to `Record<string, unknown>`; rejections retain the boundary's error translation.
 */
const readFixtureDocument = async (): Promise<Record<string, unknown>> =>
  JSON.parse(await readFile(fixturePath, 'utf8')) as Record<string, unknown>

/**
 * Build upload preview artifacts while retaining the SDK generation conventions.
 * @returns A Promise resolving to `import("packages/sdk-generator/src/generator/generate/artifacts").UploadPreviewArtifact[]`; rejections retain the boundary's error translation.
 */
const generateUploadPreviewArtifacts = async () => {
  const outputPath = await mkdtemp(
    path.join(os.tmpdir(), 'specemit-upload-artifacts-'),
  )

  try {
    const [client] = await createClient({
      client: 'fetch',
      includeTests: false,
      input: await readFixtureDocument(),
      output: {
        format: false,
        lint: false,
        path: outputPath,
      },
      outputLanguage: 'typescript',
      package: {
        name: '@demo/atlas-upload-sdk',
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

    return createUploadPreviewArtifacts({
      artifacts: client.generatedArtifacts,
      sourceOperationIdsByPath: createDocumentationSourceOperationIndex(
        await readFixtureDocument(),
        client,
      ),
    })
  } finally {
    await rm(outputPath, { force: true, recursive: true })
  }
}

describe('upload docs generated artifact collection', () => {
  it('imports lowercase shared schemas used by operation types', async () => {
    const outputPath = await mkdtemp(
      path.join(os.tmpdir(), 'specemit-lowercase-shared-types-'),
    )

    try {
      const [client] = await createClient({
        client: 'fetch',
        includeTests: false,
        input: {
          components: {
            schemas: {
              customer: {
                properties: {
                  file: { $ref: '#/components/schemas/file' },
                  id: { type: 'string' },
                  import: { $ref: '#/components/schemas/import' },
                  package: { $ref: '#/components/schemas/package' },
                  source: { $ref: '#/components/schemas/source' },
                },
                type: 'object',
              },
              file: {
                properties: {
                  id: { type: 'string' },
                },
                type: 'object',
              },
              import: {
                properties: {
                  id: { type: 'string' },
                },
                type: 'object',
              },
              package: {
                properties: {
                  id: { type: 'string' },
                },
                type: 'object',
              },
              source: {
                properties: {
                  id: { type: 'string' },
                },
                type: 'object',
              },
            },
          },
          info: {
            title: 'Lowercase Shared Types API',
            version: '1.0.0',
          },
          openapi: '3.0.0',
          paths: {
            '/customers': {
              get: {
                operationId: 'listCustomers',
                parameters: [
                  {
                    in: 'query',
                    name: 'source',
                    schema: { $ref: '#/components/schemas/source' },
                  },
                ],
                responses: {
                  200: {
                    content: {
                      'application/json': {
                        schema: { $ref: '#/components/schemas/customer' },
                      },
                    },
                    description: 'OK',
                  },
                },
                tags: ['V1'],
              },
            },
          },
        },
        output: {
          format: false,
          lint: false,
          path: outputPath,
        },
        outputLanguage: 'typescript',
        package: {
          name: '@demo/lowercase-shared-types-sdk',
          private: true,
        },
        services: {
          asClass: false,
          export: true,
          operationId: true,
        },
      })

      const typeArtifacts =
        client?.generatedArtifacts?.filter((artifact) =>
          artifact.path.endsWith('.types.ts'),
        ) ?? []

      /**
       * Resource types for SDK generation.
       */
      const resourceTypes = typeArtifacts.find((artifact) =>
        artifact.content.includes('ListCustomersResponse'),
      )

      expect(resourceTypes?.content).toContain('export type binary')
      expect(resourceTypes?.content).toContain('export type customer')
      expect(resourceTypes?.content).toContain('export type source')
      expect(resourceTypes?.content).toContain('export type _import')
      expect(resourceTypes?.content).toContain('export type _package')
      expect(resourceTypes?.content).not.toContain(' import,')
      expect(resourceTypes?.content).not.toContain(' package,')
    } finally {
      await rm(outputPath, { force: true, recursive: true })
    }
  })

  it('collects deterministic SDK and docs artifacts for upload previews', async () => {
    const firstRun = await generateUploadPreviewArtifacts()
    const secondRun = await generateUploadPreviewArtifacts()

    /**
     * Paths for SDK generation.
     */
    const paths = firstRun.map((artifact) => artifact.path)

    expect(firstRun.length).toBeGreaterThan(8)
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toContain('index.ts')
    expect(paths).toContain('docs/overview.md')
    expect(paths).toContain('docs/reference/index.mdx')
    expect(firstRun.map((artifact) => artifact.kind)).toContain('sdk')
    expect(firstRun.map((artifact) => artifact.kind)).toContain('docs')
    expect(firstRun.map((artifact) => artifact.kind)).toContain('metadata')
    expect(firstRun.map((artifact) => artifact.path)).toEqual(
      secondRun.map((artifact) => artifact.path),
    )
    expect(firstRun.map((artifact) => artifact.hash)).toEqual(
      secondRun.map((artifact) => artifact.hash),
    )

    for (const artifact of firstRun) {
      expect(artifact.name.length).toBeGreaterThan(0)
      expect(artifact.language.length).toBeGreaterThan(0)
      expect(artifact.content.trim().length).toBeGreaterThan(0)
      expect(artifact.hash).toMatch(/^[a-f0-9]{64}$/)
    }

    /**
     * Operation doc for SDK generation.
     */
    const operationDoc = firstRun.find(
      (artifact) => artifact.path === 'docs/reports/create-project-report.md',
    )
    expect(operationDoc?.sourceOperationIds).toEqual(['createProjectReport'])
    expect(operationDoc?.content).toContain('```ts title="SDK usage"')
    expect(operationDoc?.content).toContain('## Endpoint')
    expect(operationDoc?.content).toContain(
      '| Method | Path | SDK method | Resource group |',
    )
    expect(operationDoc?.content).toContain('## Request Body')
    expect(operationDoc?.content).toContain('Body is required.')
    expect(operationDoc?.content).toContain('Example source: explicit.')
    expect(operationDoc?.content).toContain('### Success responses')
    expect(operationDoc?.content).toContain('### Error responses')

    /**
     * Reference overview for SDK generation.
     */
    const referenceOverview = firstRun.find(
      (artifact) => artifact.path === 'docs/reference/index.mdx',
    )
    expect(referenceOverview?.content).toContain('> API reference ready:')
    expect(referenceOverview?.content).toContain('## Start here')
    expect(referenceOverview?.content).toContain(
      '1. Configure the SDK client in [SDK setup](sdk-configuration).',
    )
    expect(referenceOverview?.content).toContain('## API readiness')
    expect(referenceOverview?.content).toContain('| Signal | Status |')
    expect(referenceOverview?.content).toContain('## How generation works')
    expect(referenceOverview?.content).toContain('```mermaid')
    expect(referenceOverview?.content).toContain(
      'contract["OpenAPI contract"] --> model["Parsed API model"]',
    )
    expect(referenceOverview?.content).toContain(
      'groups --> group_0["Projects (2 ops)"]',
    )
    expect(referenceOverview?.content).toContain(
      'group_0 --> group_0_sdk["sdk.projects.*"]',
    )
    expect(referenceOverview?.content).toContain(
      'group_1 --> group_1_sdk["sdk.projects.reports.*"]',
    )
    expect(referenceOverview?.content).toContain('## User Journey')
    expect(referenceOverview?.content).toContain(
      '```mermaid title="User Journey"',
    )
    expect(referenceOverview?.content).toContain('journey')
    expect(referenceOverview?.content).toContain(
      'Pass the OpenAPI document to Specemit: 5: User',
    )
    expect(referenceOverview?.content).toContain(
      'Generate API reference pages: 5: Generator',
    )
    expect(referenceOverview?.content).toContain(
      'Review overview and API reference: 5: User',
    )
    expect(referenceOverview?.content).toContain(
      'Open diagram image for a clean view: 5: User',
    )
    expect(referenceOverview?.content).toContain('## Generated resources')
    expect(referenceOverview?.content).toContain(
      '| Surface | Generated for this API | Use it for |',
    )
    expect(referenceOverview?.content).toContain(
      '| Resource map | Projects (2), Reports (1) |',
    )
    expect(referenceOverview?.content).toContain('## Reference File Tree')
    expect(referenceOverview?.content).toContain('`docs/`')
    expect(referenceOverview?.content).toContain(
      '| Operation | Endpoint | SDK Method |',
    )
    expect(referenceOverview?.content).toContain('## What to read next')
    expect(referenceOverview?.content).toContain(
      '[Get project](projects/get-project)',
    )

    /**
     * Reference operation doc for SDK generation.
     */
    const referenceOperationDoc = firstRun.find(
      (artifact) =>
        artifact.path ===
        'docs/reference/(api)/reports/create-project-report.mdx',
    )
    expect(referenceOperationDoc?.content).toContain('```ts title="SDK usage"')
    expect(referenceOperationDoc?.content).toContain('## Endpoint')
    expect(referenceOperationDoc?.content).toContain('### Required parameters')
    expect(referenceOperationDoc?.content).toContain('### Success responses')
    expect(referenceOperationDoc?.content).toContain('### Error responses')
  })
})
