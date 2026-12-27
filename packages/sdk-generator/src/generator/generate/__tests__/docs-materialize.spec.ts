import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

import {
  createClient,
  createDocumentationModel,
  materializeDocumentationModel,
} from '../../..'
import {
  createDocumentationArtifacts,
  createRenderedDocsPreview,
} from '../docs'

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
 * Read fixture for SDK generation.
 * @returns A Promise resolving to `Record<string, unknown>`; rejections retain the boundary's error translation.
 */
const readFixture = async (): Promise<Record<string, unknown>> =>
  JSON.parse(await readFile(fixturePath, 'utf8')) as Record<string, unknown>

/**
 * Build materialization while retaining the SDK generation conventions.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
const createMaterialization = async () => {
  const outputPath = await mkdtemp(
    path.join(os.tmpdir(), 'specemit-docs-materialize-'),
  )

  try {
    const openApi = await readFixture()
    const [client] = await createClient({
      client: 'fetch',
      includeTests: false,
      input: openApi,
      output: {
        format: false,
        lint: false,
        path: outputPath,
      },
      outputLanguage: 'typescript',
      package: {
        name: '@demo/materialized-docs-sdk',
        private: true,
      },
      services: {
        asClass: false,
        export: true,
        operationId: true,
      },
    })

    if (!client) {
      throw new Error('Expected parsed client')
    }

    const model = createDocumentationModel({ client, openApi })
    return {
      client,
      materialization: materializeDocumentationModel(model),
      model,
      openApi,
    }
  } finally {
    await rm(outputPath, { force: true, recursive: true })
  }
}

describe('documentation model materialization', () => {
  it('materializes model pages, navigation, docs artifacts, and source metadata', async () => {
    const { materialization, model } = await createMaterialization()

    expect(materialization.navigation).toEqual(model.navigation)
    expect(materialization.pages.map((page) => page.id)).toEqual(
      materialization.preview.pages.map((page) => page.id),
    )
    expect(materialization.preview.pages).toEqual(materialization.pages)
    expect(materialization.preview.overview?.id).toBe('overview')

    /**
     * Paths for SDK generation.
     */
    const paths = materialization.artifacts.map((artifact) => artifact.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toContain('docs/overview.md')
    expect(paths).toContain('docs/reference/index.mdx')
    expect(paths).toContain(
      'docs/reference/(api)/reports/create-project-report.mdx',
    )

    const operationIds = materialization.sourceOperationIdsByPath.get(
      'docs/reports/create-project-report.md',
    )
    expect(operationIds).toEqual(['createProjectReport'])
    expect(
      materialization.sourceOperationIdsByPath.get(
        'docs/reference/(api)/reports/create-project-report.mdx',
      ),
    ).toEqual(['createProjectReport'])

    /**
     * Operation artifact for SDK generation.
     */
    const operationArtifact = materialization.artifacts.find(
      (artifact) => artifact.path === 'docs/reports/create-project-report.md',
    )
    expect(operationArtifact?.content).toContain('## Endpoint')
    expect(operationArtifact?.content).toContain('## Request Body')
    expect(operationArtifact?.sourceLocations).toEqual([
      expect.objectContaining({
        kind: 'operation',
        operationId: 'createProjectReport',
      }),
    ])

    /**
     * Tag meta for SDK generation.
     */
    const tagMeta = materialization.artifacts.find(
      (artifact) => artifact.path === 'docs/reference/(api)/reports/meta.json',
    )
    expect(tagMeta?.content).toContain('"title": "Reports"')
    expect(tagMeta?.content).toContain('"create-project-report"')
  })

  it('is deterministic and does not mutate the model', async () => {
    const { materialization: first, model } = await createMaterialization()
    const modelBefore = JSON.stringify(model)
    const second = materializeDocumentationModel(model)

    expect(second.artifacts).toEqual(first.artifacts)
    expect(second.preview).toEqual(first.preview)
    expect(second.sourceOperationIdsByPath).toEqual(
      first.sourceOperationIdsByPath,
    )
    expect(JSON.stringify(model)).toBe(modelBefore)
  })

  it('routes no-override artifact and preview entry points through the model', async () => {
    const { client, materialization, model, openApi } =
      await createMaterialization()
    const config = {
      client: { name: 'fetch' as const },
      name: undefined,
      output: { format: false as const, lint: false as const, path: '' },
    }

    expect(
      createDocumentationArtifacts(
        openApi as Parameters<typeof createDocumentationArtifacts>[0],
        client,
        config,
      ),
    ).toEqual(materialization.artifacts)
    expect(
      createRenderedDocsPreview({
        artifacts: [],
        client,
        openApi,
      }),
    ).toEqual(materialization.preview)
    expect(materialization.preview.pages).toEqual(
      materializeDocumentationModel(model).preview.pages,
    )
  })
})
