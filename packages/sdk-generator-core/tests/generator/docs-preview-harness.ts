/**
 * Harness for specs that read the rendered docs preview. It generates the
 * SDK for one fixture under `tests/fixtures/openapi` in dry-run mode, turns
 * the generated files into preview artifacts and renders the docs preview
 * with `docs/preview.ts`, the renderer used when no parsed client is at hand.
 * The preview is returned as its JSON text, which is all the specs need to
 * assert what a page prints. `modelPreviewFixture` reads the same preview
 * from the documentation model, the path the `docs` target takes. Nothing is
 * written to disk.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import { createClientEffect, createDocumentationModel } from '../../src/index'
import { createUploadPreviewArtifacts } from '../../src/generator/generate/artifacts'
import { createRenderedDocsPreview } from '../../src/generator/generate/docs/preview'
import type { FixtureOptions } from './generated-names-harness.types'

/**
 * Render the docs preview of one fixture contract.
 * @param name - File name under `tests/fixtures/openapi`.
 * @param options - Generator options the spec sets; the same grouping is given to the generator and to the preview.
 * @returns A lazy Effect yielding the preview serialized as JSON text; it needs the generator services and fails with the generator's typed error when generation is rejected.
 */
export const previewFixture = (name: string, options: FixtureOptions = {}) =>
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
      ...options,
    }).pipe(
      Effect.map(([client]) =>
        JSON.stringify(
          createRenderedDocsPreview({
            artifacts: createUploadPreviewArtifacts({
              artifacts: client?.generatedArtifacts ?? [],
            }),
            clientName: 'fetch',
            grouping: options.grouping,
            openApi: input,
          }),
          null,
          1,
        ),
      ),
    )
  })

/**
 * Build the documentation model of a fixture and serialize the preview it carries.
 * @param name - Fixture file name under `tests/fixtures/openapi`.
 * @param options - Generator options the spec sets; the same grouping is given to the generator and to the model.
 * @returns A lazy Effect yielding `generatedOutput.preview` as JSON text; it needs the generator services and fails with the generator's typed error when generation is rejected.
 */
export const modelPreviewFixture = (
  name: string,
  options: FixtureOptions = {},
) =>
  Effect.suspend(() => {
    const input = JSON.parse(
      readFileSync(
        fileURLToPath(new URL(`../fixtures/openapi/${name}`, import.meta.url)),
        'utf8',
      ),
    )
    return createClientEffect({
      input,
      output: 'docs-model',
      dryRun: true,
      ...options,
    }).pipe(
      Effect.flatMap(([client]) =>
        client === undefined
          ? Effect.die(new Error(`No client was generated for ${name}.`))
          : Effect.succeed(client),
      ),
      Effect.map((client) =>
        JSON.stringify(
          createDocumentationModel({
            client,
            openApi: input,
            config: {
              client: { name: 'fetch' },
              grouping: options.grouping,
              name: undefined,
              output: { format: false, lint: false, path: '' },
            },
          }).generatedOutput?.preview ?? null,
        ),
      ),
    )
  })
