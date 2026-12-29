/**
 * Input type of `formatMcpProject`: exactly what `createArtifactManifest`
 * takes, where `files` are the planned files before formatting.
 */
import type { createArtifactManifest } from '@specemit/sdk-generator-shared/generator/artifact-workflows/manifest'

/** Canonical contract, normalized options, planned files, diagnostics and the selected operation ids. */
export type McpProjectInput = Parameters<typeof createArtifactManifest>[0]
