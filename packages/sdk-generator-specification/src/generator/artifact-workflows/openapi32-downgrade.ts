/**
 * Lowers an OpenAPI 3.2 document to the canonical 3.1 dialect. 3.2 is a
 * superset of 3.1 for everything the generators emit, so the document keeps
 * its paths, schemas and security as written and only the 3.2-only constructs
 * are removed: the `query` method and `additionalOperations` of a path item,
 * the root `$self`, the tag fields `parent`, `kind` and `summary`, and a media
 * type's `itemSchema`. Removed operations and stream schemas are reported as
 * warnings because generated output loses them; metadata is reported as info.
 * Any other 3.2-only field is left in place and surfaces as a conformance
 * warning when the canonical document is validated as 3.1.
 */
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  pointerToken,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { visitContractObjects } from './contract-traversal'
import { createTally, noteRepair, reportRepair } from './repair-report'

/** Version written into the canonical document, matching the upgrader. */
const canonicalVersion = '3.1.1'

/** Path Item members that only exist in OpenAPI 3.2. */
const pathItemFields = ['query', 'additionalOperations'] as const

/** Tag Object members that only exist in OpenAPI 3.2. */
const tagFields = ['parent', 'kind', 'summary'] as const

/**
 * Remove the named members from an object.
 * @param node - Object to edit in place.
 * @param keys - Member names to delete when present.
 * @returns True when at least one member was removed.
 */
const removeKeys = (node: JsonObject, keys: readonly string[]): boolean => {
  const present = keys.filter((key) => key in node)
  for (const key of present) delete node[key]
  return present.length > 0
}

/**
 * Remove operations that OpenAPI 3.1 cannot express.
 * @param document - Document being lowered; mutated in place.
 * @param diagnostics - Receives the dropped-operation warning.
 * @returns Nothing.
 */
const dropPathItemFields = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const dropped = createTally()
  for (const [route, pathItem] of Object.entries(record(document.paths)))
    if (isRecord(pathItem) && removeKeys(pathItem, pathItemFields))
      noteRepair(dropped, `/paths/${pointerToken(route)}`)
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_32_OPERATION_DROPPED',
      severity: 'warning',
      message:
        'OpenAPI 3.2 `query` and `additionalOperations` path item operations are not supported and were dropped.',
      dropped: true,
    },
    dropped,
  )
}

/**
 * Remove 3.2-only document metadata and streaming item schemas.
 * @param document - Document being lowered; mutated in place.
 * @param diagnostics - Receives the metadata and `itemSchema` findings.
 * @returns Nothing.
 */
const dropMetadataFields = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const metadata = createTally()
  const streams = createTally()
  if (removeKeys(document, ['$self'])) noteRepair(metadata, '/$self')
  const tags = Array.isArray(document.tags) ? document.tags : []
  tags.forEach((tag, index) => {
    if (isRecord(tag) && removeKeys(tag, tagFields))
      noteRepair(metadata, `/tags/${index}`)
  })
  visitContractObjects(document, (node, pointer) => {
    if (removeKeys(node, ['itemSchema'])) noteRepair(streams, pointer)
  })
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_32_METADATA_DROPPED',
      severity: 'info',
      message:
        'OpenAPI 3.2 `$self` and tag `parent`, `kind` and `summary` are not used and were removed.',
      dropped: true,
    },
    metadata,
  )
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_32_ITEM_SCHEMA_DROPPED',
      severity: 'warning',
      message:
        'OpenAPI 3.2 `itemSchema` for streamed media types is not supported and was dropped.',
      dropped: true,
    },
    streams,
  )
}

/**
 * Rewrite an OpenAPI 3.2 document as OpenAPI 3.1.
 * @param document - Validated 3.2 document; mutated in place and returned
 * declaring `openapi: 3.1.1`.
 * @param diagnostics - Receives a notice that the document was lowered, then
 * one finding per kind of construct that was removed.
 * @returns Nothing.
 */
export const downgradeOpenApi32 = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  document.openapi = canonicalVersion
  diagnostics.push({
    code: 'OPENAPI_32_NORMALIZED',
    severity: 'info',
    phase: 'normalize',
    message:
      'OpenAPI 3.2 document was normalized to OpenAPI 3.1; 3.2-only constructs (`query` and `additionalOperations` operations, `$self`, tag `parent`/`kind`, `itemSchema`) are not generated.',
    pointer: '/openapi',
  })
  dropPathItemFields(document, diagnostics)
  dropMetadataFields(document, diagnostics)
}
