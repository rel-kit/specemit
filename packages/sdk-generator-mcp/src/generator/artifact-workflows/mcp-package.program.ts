/**
 * Plans the MCP server as a workspace package. It generates the SDK package in
 * memory with the options the `sdk` target uses, arranges the project on top of
 * it (`mcp-package.ts`) and hands back the SDK files the type check needs: the
 * imports of the MCP package resolve only beside them. Without package options
 * the standalone project is returned as it is.
 */
import * as Effect from 'effect/Effect'
import { createClientFromCanonicalProgram } from '@specemit/sdk-generator-core'
import { skipTypeCheck } from '@specemit/sdk-generator-core/generator/generate/skipTypeCheck'
import type { McpSdkDomain } from '@specemit/sdk-generator-core/generator/artifact-workflows/sdk.types'
import type { NormalizedMcpOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts.types'
import { workflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ArtifactFile,
  CanonicalOpenApi,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { arrangeMcpPackage } from './mcp-package'
import type { McpPackagePlan } from './mcp-package.types'

/**
 * Generate the SDK package the MCP package depends on, without writing it.
 * @param canonical - Canonical contract.
 * @param options - MCP options with the SDK's name and grouping.
 * @param name - Name of the SDK package.
 * @returns A lazy Effect yielding the package's files; it fails with `ArtifactWorkflowError` (phase `client`).
 */
const sdkPackage = (
  canonical: CanonicalOpenApi,
  options: NormalizedMcpOptions,
  name: string,
) =>
  createClientFromCanonicalProgram(canonical, {
    client: 'fetch',
    dryRun: true,
    grouping: options.grouping,
    output: { format: false, lint: false, path: 'sdk' },
    outputLanguage: 'typescript',
    package: { name, structure: { referencePages: false } },
  }).pipe(
    Effect.map(([client]) =>
      (client?.generatedArtifacts ?? []).map(
        ({ path, content }): ArtifactFile => ({ path, content }),
      ),
    ),
    Effect.mapError((error) => workflowError(error, 'client')),
  )

/**
 * Plan the project's files in the requested structure.
 * @param canonical - Canonical contract.
 * @param options - MCP options; `package` selects the package structure.
 * @param files - Files of the standalone project, unformatted.
 * @param domains - Resources that have tools.
 * @returns A lazy Effect yielding the files to write and those only the type check needs; it fails with `ArtifactWorkflowError`.
 */
export const planMcpPackage = Effect.fn('mcp.package')(
  function* (
    canonical: CanonicalOpenApi,
    options: NormalizedMcpOptions,
    files: readonly ArtifactFile[],
    domains: readonly McpSdkDomain[],
  ) {
    const settings = options.package
    if (!settings) return { files, companions: [] } satisfies McpPackagePlan
    const { name } = settings.sdk
    const sdk = yield* sdkPackage(canonical, options, name)
    const arranged = yield* Effect.try({
      /**
       * Arrange the project; an unexpected exception becomes the workflow's error.
       * @returns The package's files.
       */
      try: () => arrangeMcpPackage({ options: settings, files, domains, sdk }),

      /**
       * Translate the exception.
       * @param cause - Exception thrown while arranging.
       * @returns The `ArtifactWorkflowError`.
       */
      catch: (cause) => workflowError(cause, 'mcp'),
    })
    const companions = sdk
      .filter(({ path }) => path === 'package.json' || path.endsWith('.ts'))
      .map((file) => ({
        path: `node_modules/${name}/${file.path}`,
        content: skipTypeCheck(file),
      }))
    return { files: arranged, companions } satisfies McpPackagePlan
  },
  (effect) => observeOperation('mcp.package', effect, 'Debug'),
)
