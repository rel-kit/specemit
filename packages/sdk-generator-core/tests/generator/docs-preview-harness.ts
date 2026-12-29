/**
 * Harness for specs that read the rendered docs preview. It generates the
 * SDK for one fixture under `tests/fixtures/openapi` in dry-run mode, turns
 * the generated files into preview artifacts and renders the docs preview
 * with `docs/preview.ts`, the renderer used when no parsed client is at hand.
 * The preview is returned as its JSON text, which is all the specs need to
 * assert what a page prints. Nothing is written to disk.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import { createClientEffect } from '../../src/index'
import { createUploadPreviewArtifacts } from '../../src/generator/generate/artifacts'
import { createRenderedDocsPreview } from '../../src/generator/generate/docs/preview'

/**
 * Render the docs preview of one fixture contract.
 * @param name - File name under `tests/fixtures/openapi`.
 * @returns A lazy Effect yielding the preview serialized as JSON text; it needs the generator services and fails with the generator's typed error when generation is rejected.
 */
export const previewFixture = (name: string) =>
  Effect.suspend(() => {
    const input = JSON.parse(
      readFileSync(
        fileURLToPath(new URL(`../fixtures/openapi/${name}`, import.meta.url)),
        'utf8',
      ),
    )
    return createClientEffect({
      input,
      output: 'docs-preview',
      dryRun: true,
    }).pipe(
      Effect.map(([client]) =>
        JSON.stringify(
          createRenderedDocsPreview({
            artifacts: createUploadPreviewArtifacts({
              artifacts: client?.generatedArtifacts ?? [],
            }),
            clientName: 'fetch',
            openApi: input,
          }),
          null,
          1,
        ),
      ),
    )
  })
