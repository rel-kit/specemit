/**
 * The step between rendering an MCP project and verifying it: every planned
 * file goes through the ambient `CodeFormatter` (Prettier with specemit's
 * fixed options, or nothing under `--no-format`), and the artifact manifest is
 * built from the formatted files, so its digests, the type-check and the
 * files on disk all describe the same bytes. `mcp.ts` calls it once per
 * generation. One file is passed through byte for byte: `openapi.json`, the
 * normalized specification, which the `openapi` and `scalar` targets also
 * write unformatted so that the three copies are identical. Formatting
 * itself cannot fail; an unsafe or duplicate path
 * rejected by the manifest becomes the workflow's `ArtifactWorkflowError`.
 */
import * as Effect from 'effect/Effect'
import { CodeFormatter } from '@specemit/sdk-generator-shared/formatting/code-formatter.service'
import { workflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { createArtifactManifest } from '@specemit/sdk-generator-shared/generator/artifact-workflows/manifest'
import type { McpProjectInput } from './mcp-project-format.types'

/** Files written exactly as planned: the normalized specification. */
const verbatim: ReadonlySet<string> = new Set(['openapi.json'])

/**
 * Format the planned project files and describe them in a manifest.
 * @param input - The manifest's inputs with the planned, unformatted files.
 * @returns A lazy Effect yielding the files in planned order, formatted except for `openapi.json`, the manifest over them and the formatting report; it fails with `ArtifactWorkflowError` (phase `mcp`) when the manifest rejects a path.
 */
export const formatMcpProject = Effect.fn('mcp.format')(function* (
  input: McpProjectInput,
) {
  const formatter = yield* CodeFormatter
  const formatted = yield* formatter.formatFiles(input.files, {
    keep: verbatim,
  })
  const files = [...formatted.files]
  const manifest = yield* Effect.try({
    try: () => createArtifactManifest({ ...input, files }),
    catch: (cause) => workflowError(cause, 'mcp'),
  })
  return { files, manifest, formatting: formatted.report }
})
