import type { ModelAwareRenderedDocsPreviewOptions } from './docs.types'
import type { OpenApi } from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'

import { createDocumentationModel as buildDocumentationModel } from './docs/model'
import {
  createRenderedDocsPreview as createDirectRenderedDocsPreview,
  type CreateRenderedDocsPreviewOptions,
  type RenderedDocumentationPreview as DocsPreview,
} from './docs/preview'
import { materializeDocumentationModel as materializeModel } from './docs/materialize'

export { createDocumentationSourceOperationIndex } from './docs/artifacts'
export {
  createDocumentationModel,
  type CreateDocumentationModelOptions,
} from './docs/model'
export {
  materializeDocumentationModel,
  type DocumentationModelMaterialization,
} from './docs/materialize'

export type {
  CreateRenderedDocsPreviewOptions,
  RenderedDocsNavItem,
  RenderedDocsPage,
  RenderedDocumentationPreview,
} from './docs/preview'

/**
 * Build documentation artifacts while retaining the SDK generation conventions.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `import("packages/sdk-generator/src/generator/generate/artifacts").GeneratedSdkArtifactInput[]` result.
 */
export const createDocumentationArtifacts = (
  openApi: OpenApi,
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output'>,
) =>
  materializeModel(buildDocumentationModel({ client, config, openApi }))
    .artifacts

/**
 * Build rendered docs preview while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `DocsPreview` result.
 */
export const createRenderedDocsPreview = ({
  artifacts,
  client,
  clientName,
  configuredName,
  grouping,
  openApi,
  outputPath,
  sourceFileName,
}: ModelAwareRenderedDocsPreviewOptions): DocsPreview => {
  if (!client) {
    return createDirectRenderedDocsPreview({
      artifacts,
      clientName,
      configuredName,
      grouping,
      openApi,
      outputPath,
      sourceFileName,
    })
  }

  return materializeModel(
    buildDocumentationModel({
      client,
      config: {
        client: { name: clientName ?? 'fetch' },
        grouping,
        name: configuredName,
        output: { format: false, lint: false, path: outputPath ?? '' },
      },
      openApi,
      sourceFileName,
    }),
  ).preview
}

export {
  createDocumentationNodeId,
  createMethodPathOperationKey,
  normalizeDocumentationPath,
  resolveDocumentationOperationIdentities,
  type DocumentationNodeField,
  type DocumentationNodeIdInput,
  type DocumentationOperationIdentity,
  type DocumentationOperationIdentityInput,
} from '@specemit/sdk-generator-shared/generator/generate/docs/ids'
export type {
  DocNodeId,
  DocumentationEditableKind,
  DocumentationModel,
  DocumentationNode,
  DocumentationNodeId,
  DocumentationNodeKind,
  DocumentationPage,
  DocumentationPageKind,
  EditableDocumentationNode,
  GeneratedDocumentationStructure,
  GeneratedDocumentationTable,
  GeneratedEndpointStructure,
  GeneratedExamplesStructure,
  GeneratedParameterTableStructure,
  GeneratedRequestBodyStructure,
  GeneratedResponseTableStructure,
  GeneratedSchemaStructure,
  GeneratedSdkSnippetStructure,
  GeneratedStructure,
  GeneratedStructureDocumentationNode,
  GeneratedSecurityStructure,
  GeneratedTableStructure,
} from './docs/model'
