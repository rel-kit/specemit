import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

import {
  createClient,
  createDocumentationSourceOperationIndex,
  createRenderedDocsPreview,
  createUploadPreviewArtifacts,
} from '../../src'
import type { RenderedDocsNavItem, RenderedDocsPage } from '../../src'

/**
 * Package root used by regression verification.
 */
const packageRoot = path.resolve(import.meta.dir, '../..')

/**
 * Baseline path used by regression verification.
 */
const baselinePath = new URL('./docs-baseline.json', import.meta.url)

/**
 * Entries used by regression verification.
 */
const entries = [
  {
    fixture: 'petstore-v3.json',
    id: 'openapi-3.0-petstore',
  },
  {
    fixture: 'upload-docs-demo-v3.json',
    id: 'openapi-3.1-upload-docs',
  },
] as const

/**
 * Sha256 for regression verification.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `string` result.
 */
const sha256 = (content: string): string =>
  createHash('sha256').update(content).digest('hex')

/**
 * Read fixture for regression verification.
 * @param fixture - Fixture supplied to this operation under its declared contract.
 * @returns A Promise resolving to `Record<string, unknown>`; rejections retain the boundary's error translation.
 */
const readFixture = async (fixture: string): Promise<Record<string, unknown>> =>
  JSON.parse(
    await readFile(path.join(packageRoot, 'fixtures', fixture), 'utf8'),
  ) as Record<string, unknown>

/**
 * Compact navigation for regression verification.
 * @param items - Input collection whose members are selected or transformed by this helper.
 * @returns The `unknown[]` result.
 */
const compactNavigation = (items: readonly RenderedDocsNavItem[]): unknown[] =>
  items.map(({ children, id, operationId, path: itemPath, title }) => ({
    ...(children ? { children: compactNavigation(children) } : {}),
    id,
    ...(operationId ? { operationId } : {}),
    path: itemPath,
    title,
  }))

/**
 * Compact page for regression verification.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `{ title: string; sourceArtifactPath?: string | undefined; operationId?: string | undefined; bytes: number; contentSha256: string; id: string; kind: "tag" | "operation" | "overview"; }` result.
 */
const compactPage = ({
  content,
  id,
  kind,
  operationId,
  sourceArtifactPath,
  title,
}: RenderedDocsPage) => {
  const serializedContent = JSON.stringify(content)

  return {
    bytes: Buffer.byteLength(serializedContent),
    contentSha256: sha256(serializedContent),
    id,
    kind,
    ...(operationId ? { operationId } : {}),
    ...(sourceArtifactPath ? { sourceArtifactPath } : {}),
    title,
  }
}

/**
 * Build docs baseline while retaining the regression verification conventions.
 * @param entry - Selected manifest, contract or documentation entry.
 * @returns A Promise resolving to the declared result after owned asynchronous work completes.
 */
const generateDocsBaseline = async (entry: (typeof entries)[number]) => {
  const fixturePath = path.join(packageRoot, 'fixtures', entry.fixture)
  const openApi = await readFixture(entry.fixture)
  const outputPath = await mkdtemp(
    path.join(os.tmpdir(), `specemit-docs-baseline-${entry.id}-`),
  )

  try {
    const [client] = await createClient({
      client: 'fetch',
      includeTests: false,
      input: fixturePath,
      output: {
        format: false,
        lint: false,
        path: outputPath,
      },
      outputLanguage: 'typescript',
      package: {
        name: '@demo/docs-baseline-sdk',
        private: true,
      },
      services: {
        asClass: false,
        export: true,
        operationId: true,
      },
    })

    if (!client?.generatedArtifacts) {
      throw new Error(`No generated artifacts for ${entry.fixture}`)
    }

    const artifacts = createUploadPreviewArtifacts({
      artifacts: client.generatedArtifacts,
      sourceOperationIdsByPath: createDocumentationSourceOperationIndex(
        openApi as Parameters<
          typeof createDocumentationSourceOperationIndex
        >[0],
        client,
      ),
    })
    const preview = createRenderedDocsPreview({
      artifacts,
      clientName: 'fetch',
      openApi,
      sourceFileName: entry.fixture,
    })

    return {
      artifacts: artifacts
        .filter((artifact) => artifact.path.startsWith('docs/'))
        .map(({ content, kind, path: artifactPath }) => ({
          bytes: Buffer.byteLength(content),
          contentSha256: sha256(content),
          kind,
          path: artifactPath,
        })),
      fixture: entry.fixture,
      id: entry.id,
      openapi: openApi.openapi,
      preview: {
        navigation: compactNavigation(preview.navigation),
        pages: preview.pages.map(compactPage),
        sourceArtifactPaths: preview.sourceArtifactPaths,
      },
    }
  } finally {
    await rm(outputPath, { force: true, recursive: true })
  }
}

describe('generated docs compatibility baselines', () => {
  it('keeps representative OpenAPI 3.0 and 3.1 docs output stable', async () => {
    const first = await Promise.all(entries.map(generateDocsBaseline))
    const second = await Promise.all(entries.map(generateDocsBaseline))

    expect(second).toEqual(first)

    if (process.env.UPDATE_SDK_DOCS_BASELINE === '1') {
      await Bun.write(
        baselinePath,
        `${JSON.stringify({ baselineVersion: 1, entries: first }, null, 2)}\n`,
      )
      return
    }

    const baseline = JSON.parse(await Bun.file(baselinePath).text()) as {
      /**
       * Baseline version retained by the regression verification contract.
       */
      baselineVersion: number

      /**
       * Entries retained by the regression verification contract.
       */
      entries: unknown
    }

    expect(baseline.baselineVersion).toBe(1)
    expect(first).toEqual(baseline.entries)
  }, 180_000)
})
