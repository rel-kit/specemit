/**
 * Decides which contract family and version an upload declares and rejects the
 * ones the generators cannot read. Postman collections are recognised by their
 * `info.schema` and `item` members; everything else must be Swagger 2.0 or
 * OpenAPI 3.0, 3.1 or 3.2. The version is reported exactly as written and the
 * rejection is thrown as an `ArtifactWorkflowError` for the workflow to
 * translate.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { SourceVersion } from './specification.types'

/** OpenAPI versions that share the canonical 3.1 pipeline. */
const supportedOpenApi = /^3\.[012]\.\d+$/

/**
 * Tell whether a declared version belongs to the OpenAPI 3.2 line.
 * @param version - Version string as written in the upload.
 * @returns True for `3.2.x`.
 */
export const isOpenApi32 = (version: string): boolean =>
  version.startsWith('3.2.')

/**
 * Read the declared family and version of a parsed upload.
 * @param parsed - Root object of the uploaded document.
 * @returns The family flag and the version as written.
 * @throws ArtifactWorkflowError `UNSUPPORTED_SPECIFICATION_VERSION` when the
 * upload is neither a Postman collection, Swagger 2.0, nor OpenAPI 3.0-3.2.
 */
export const detectSourceVersion = (parsed: JsonObject): SourceVersion => {
  const info = parsed.info
  if (
    isRecord(info) &&
    typeof info.schema === 'string' &&
    Array.isArray(parsed.item)
  )
    return {
      postman: true,
      version: info.schema.includes('v2.0') ? '2.0' : '2.1',
    }
  const version = String(parsed.openapi ?? parsed.swagger ?? '')
  if (version !== '2.0' && !supportedOpenApi.test(version))
    throw workflowFailure(
      'UNSUPPORTED_SPECIFICATION_VERSION',
      'parse',
      'Expected OpenAPI 3.0/3.1/3.2, Swagger 2.0, or Postman Collection v2.',
    )
  return { postman: false, version }
}
