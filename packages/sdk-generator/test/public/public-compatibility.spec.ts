import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'

describe('public package compatibility', () => {
  it('preserves root exports and Promise-shaped createClient results', async () => {
    const root = await import('@specemit/sdk-generator')
    const outputPath = await mkdtemp(
      path.join(os.tmpdir(), 'specemit-public-create-client-'),
    )

    try {
      expect(typeof root.createClient).toBe('function')
      expect(typeof root.defineConfig).toBe('function')
      expect(typeof root.createUploadPreviewArtifacts).toBe('function')
      expect(typeof root.createDocumentationSourceOperationIndex).toBe(
        'function',
      )
      expect(typeof root.createRenderedDocsPreview).toBe('function')

      const config = root.defineConfig({
        dryRun: true,
        input: path.resolve(import.meta.dir, '../../fixtures/petstore-v3.json'),
        output: outputPath,
      })
      const result = root.createClient(config)

      expect(result).toBeInstanceOf(Promise)
      expect(await result).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            models: expect.any(Array),
            services: expect.any(Array),
          }),
        ]),
      )
    } finally {
      await rm(outputPath, { force: true, recursive: true })
    }
  })

  it('preserves published subpath export resolution', async () => {
    const node = await import('@specemit/sdk-generator/node')

    expect(typeof node.createClient).toBe('function')
    expect(typeof node.defineConfig).toBe('function')
    expect(import.meta.resolve('@specemit/sdk-generator/types/config')).toMatch(
      /\/types\/config\.ts$/,
    )
    expect(import.meta.resolve('@specemit/sdk-generator/types/client')).toMatch(
      /\/types\/client\.ts$/,
    )
    expect(
      import.meta.resolve('@specemit/sdk-generator/fixtures/petstore-v3.json'),
    ).toMatch(/\/fixtures\/petstore-v3\.json$/)
  })
})
