/**
 * Public entry of the SDK generator core. It re-exports configuration,
 * documentation and generator runtime building blocks (`GeneratorLive`,
 * `makeGeneratorLive`, `BunGeneratorPlatform`) and keeps the Promise-based
 * `createClient` plus the Effect entry points that supply the default Bun
 * Layers internally (`createClientFromCanonicalProgram` uses a caller-provided
 * `GeneratorService` when present). The Node platform Layer is a separate subpath
 * (`generator/effect-core/GeneratorPlatform.node`) so importing this module
 * never loads `@effect/platform-node`.
 */
import {
  initConfigsEffect,
  ConfigurationService,
} from '@specemit/sdk-generator-config'
export {
  initConfigs,
  initConfigsEffect,
  ConfigurationService,
} from '@specemit/sdk-generator-config'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { prepareSdkProjection } from '@specemit/sdk-generator-shared/generator/artifact-workflows/sdk-projection'

import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'

import { toGenerationIssuesError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

import {
  createClientProgram,
  GeneratorLive,
  withCallerOrDefaultGenerator,
} from './generator/effect-core/GeneratorRuntime'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type {
  ClientConfig,
  UserConfig,
} from '@specemit/sdk-generator-shared/types/config'

export {
  createUploadPreviewArtifacts,
  type UploadPreviewArtifact,
} from './generator/generate/artifacts'

export {
  createDocumentationSourceOperationIndex,
  createDocumentationModel,
  materializeDocumentationModel,
  createDocumentationNodeId,
  createMethodPathOperationKey,
  normalizeDocumentationPath,
  createRenderedDocsPreview,
  resolveDocumentationOperationIdentities,
  type DocumentationNodeField,
  type DocumentationNodeIdInput,
  type DocumentationOperationIdentity,
  type DocumentationOperationIdentityInput,
  type DocNodeId,
  type DocumentationEditableKind,
  type DocumentationModel,
  type DocumentationModelMaterialization,
  type CreateDocumentationModelOptions,
  type DocumentationNode,
  type DocumentationNodeId,
  type DocumentationNodeKind,
  type DocumentationPage,
  type DocumentationPageKind,
  type EditableDocumentationNode,
  type GeneratedDocumentationStructure,
  type GeneratedDocumentationTable,
  type GeneratedEndpointStructure,
  type GeneratedExamplesStructure,
  type GeneratedParameterTableStructure,
  type GeneratedRequestBodyStructure,
  type GeneratedResponseTableStructure,
  type GeneratedSchemaStructure,
  type GeneratedSdkSnippetStructure,
  type GeneratedStructure,
  type GeneratedStructureDocumentationNode,
  type GeneratedSecurityStructure,
  type GeneratedTableStructure,
  type RenderedDocsNavItem,
  type RenderedDocsPage,
  type RenderedDocumentationPreview,
} from './generator/generate/docs'

/**
 * Generate the OpenAPI client. This method will read the OpenAPI specification and based on the
 * given language it will generate the client, including the typed models, validation schemas,
 * service layer, etc.
 * @param userConfig - Discovery overrides, client options and executable callbacks passed to c12 normalization.
 * @returns Ordered generated clients after the invocation Layer closes; rejects with the established public generation issue error.
 * @see [Typechecked composition and test-Layer examples](../../sdk-generator/examples/composition.ts)
 */

// TODO: change to accept json doc APIDocument rather than string
export async function createClient(userConfig: UserConfig): Promise<Client[]> {
  // generateMany constructs a fresh array with Effect.forEach. Its service contract
  // exposes a readonly view; the legacy Promise API retains the same mutable array.
  return Effect.runPromise(
    createClientEffect(userConfig).pipe(
      Effect.provide(Layer.merge(GeneratorLive, ConfigurationService.layer)),
    ),
  ) as Promise<Client[]>
}

/**
 * Lazily generate clients using caller-composed configuration and generator Layers.
 * @param userConfig - Discovery overrides and generation callbacks preserved by c12 normalization.
 * @returns Ordered clients or the established public generation issue failure; requires both domain services.
 * @see [Typechecked composition and test-Layer examples](../../sdk-generator/examples/composition.ts)
 */
export const createClientEffect = Effect.fn('sdk.create')(
  (userConfig: UserConfig) =>
    initConfigsEffect(userConfig).pipe(
      Effect.flatMap(createClientProgram),
      Effect.mapError(toGenerationIssuesError),
    ),
)

export {
  GeneratorLive,
  createClientProgram,
  makeGeneratorLive,
} from './generator/effect-core/GeneratorRuntime'
export { BunGeneratorPlatform } from './generator/effect-core/GeneratorPlatform.bun'
export type {
  GeneratorPlatform,
  GeneratorPlatformServices,
} from './generator/effect-core/GeneratorPlatform.types'
export { GeneratorService } from './generator/effect-core/GeneratorService'

/**
 * Server entry point: a validated in-memory contract, with config discovery disabled.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param options - Client rendering and output options; file discovery, custom request modules and plugins are excluded at this server boundary.
 * @returns A lazy ordered client result or public generation issue failure, with invocation-owned live Layers supplied and finalized internally.
 * @remarks Uses a `GeneratorService` from the caller's context when one is provided (for example `makeGeneratorLive(NodeGeneratorPlatform)`); otherwise it builds the Bun `GeneratorLive` as before.
 */
export const createClientFromCanonicalProgram = (
  canonical: CanonicalOpenApi,
  options: Omit<ClientConfig, 'input' | 'configFile' | 'plugins' | 'request'>,
) =>
  initConfigsEffect(
    {
      ...options,
      input: prepareSdkProjection(canonical.document).document,
    },
    false,
  ).pipe(
    Effect.flatMap(createClientProgram),
    Effect.mapError(toGenerationIssuesError),
    Effect.provide(ConfigurationService.layer),
    withCallerOrDefaultGenerator,
  )

/**
 * Preserve an executable user configuration while checking its public type.
 * @param config - Programmatic configuration or ordered array, including naming callbacks.
 * @returns The exact supplied object or array without discovery, copying or normalization.
 */
export function defineConfig(config: UserConfig): UserConfig {
  return config
}

export default {
  createClient,
  defineConfig,
}
