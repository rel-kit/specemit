import type { Operation } from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import { createDocumentationModel } from '../generate/docs/model'
import { materializeDocumentationModel } from '../generate/docs/materialize'
import {
  buildArtifactManifest,
  createUploadPreviewArtifacts,
} from '../generate/artifacts'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Documentation does not depend on successful SDK rendering or output validation.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param sourceFileName - Original filename retained for source format selection and diagnostics.
 * @param onProgress - Callback receiving the existing ordered progress events.
 * @returns The computed result under the existing SDK generation contract.
 */
export const createCanonicalDocumentation = (
  canonical: CanonicalOpenApi,
  sourceFileName?: string,
  onProgress?: (completed: number, total: number) => void,
) => {
  /**
   * Operations for SDK generation.
   */
  const operations: Operation[] = canonical.operations.map((operation) => ({
    id: operation.originalOperationId ?? null,
    name: operation.operationId,
    method: operation.method as Operation['method'],
    path: operation.path,
    service: operation.tags[0] ?? 'General',
    deprecated: operation.operation.deprecated === true,
    summary:
      typeof operation.operation.summary === 'string'
        ? operation.operation.summary
        : null,
    description:
      typeof operation.operation.description === 'string'
        ? operation.operation.description
        : null,
    responseHeader: null,
    responses: [],
    $refs: [],
    imports: [],
    parameters: [],
    parametersBody: null,
    parametersCookie: [],
    parametersForm: [],
    parametersHeader: [],
    parametersPath: [],
    parametersQuery: [],
  }))
  const client: Client = {
    models: [],
    server: '',
    services: [{ name: 'General', operations, $refs: [], imports: [] }],
    types: {},
    version: '1',
  }
  const documentationModel = createDocumentationModel({
    client,
    openApi: canonical.document,
    sourceFileName,
    onProgress,
  })
  const materialized = materializeDocumentationModel(documentationModel)
  const artifacts = createUploadPreviewArtifacts({
    artifacts: buildArtifactManifest(materialized.artifacts).artifacts,
    sourceOperationIdsByPath: materialized.sourceOperationIdsByPath,
  })
  return {
    documentationModel,
    artifacts,
    docsPreview: materialized.preview,
    sourceOperationIdsByPath: Object.fromEntries(
      [...materialized.sourceOperationIdsByPath].map(([path, ids]) => [
        path,
        [...ids],
      ]),
    ),
  }
}
