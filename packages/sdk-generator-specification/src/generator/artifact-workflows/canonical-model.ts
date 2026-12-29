/**
 * The synchronous canonicalization pipeline behind `canonicalizeSpecification`.
 * An upload is parsed, its declared version is checked, and an OpenAPI or
 * Swagger document is repaired, validated, upgraded to OpenAPI 3.1 and
 * repaired again; a Postman collection instead uses the projection supplied by
 * the facade. The resulting document is bounded, validated and indexed into
 * the canonical model shared by every generator.
 *
 * Diagnostics are appended in pipeline order: source repairs, source
 * conformance, Postman import, nullable enums, version lowering, canonical
 * repairs, canonical conformance, then operation identities. Every rejection is thrown as an
 * `ArtifactWorkflowError`; the caller owns the `Effect.try` boundary.
 */
import { upgrade } from '@scalar/openapi-upgrader'
import {
  artifactLimits,
  type ArtifactDiagnostic,
  type CanonicalOpenApi,
  type JsonObject,
  type SpecificationInput,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  record,
  stableJson,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import {
  dropSwaggerOperationFields,
  repairCanonicalDocument,
} from './canonical-repairs'
import {
  checkConformance,
  createConformanceLedger,
  reportOmittedFindings,
} from './conformance'
import { admitNullInNullableEnums, usesNullableKeyword } from './nullable-enum'
import { downgradeOpenApi32 } from './openapi32-downgrade'
import { repairSourceDocument } from './source-repairs'
import { moveBodyParameterReferences } from './swagger-body-parameters'
import {
  dropEmptyConsumes,
  nameTypesOfStructuredBodies,
  readSwaggerConsumes,
} from './swagger-consumes'
import { detectSourceVersion, isOpenApi32 } from './source-version'
import {
  assertSafeDocument,
  parseSpecificationInput,
} from './specification-input'
import { extractOperations } from './specification-operations'
import { assertSafeReferences } from './specification-references'
import type {
  ConformanceLedger,
  ImportedSpecification,
} from './specification.types'

/**
 * Repair and validate an uploaded OpenAPI or Swagger document.
 * @param parsed - Root object of the upload; it is not modified.
 * @param diagnostics - Receives source repair and conformance findings.
 * @param ledger - Conformance findings reported so far in this run.
 * @returns A repaired copy that is ready for the upgrader.
 * @throws ArtifactWorkflowError for an unusable reference or a broken
 * document skeleton.
 */
const prepareSource = (
  parsed: JsonObject,
  diagnostics: ArtifactDiagnostic[],
  ledger: ConformanceLedger,
): JsonObject => {
  assertSafeReferences(parsed)
  const working = structuredClone(parsed)
  repairSourceDocument(working, diagnostics)
  checkConformance(working, diagnostics, ledger)
  return working
}

/**
 * Upgrade a prepared document to the canonical OpenAPI 3.1 dialect.
 * @param working - Repaired copy from `prepareSource`; the upgrader may reuse it.
 * @param version - Declared source version, which selects the version repairs.
 * @param diagnostics - Receives nullable enum, version lowering and Swagger
 * cleanup findings.
 * @returns The OpenAPI 3.1 document.
 */
const upgradeSource = (
  working: JsonObject,
  version: string,
  diagnostics: ArtifactDiagnostic[],
): JsonObject => {
  if (usesNullableKeyword(version))
    admitNullInNullableEnums(working, diagnostics)
  // An empty `consumes` would make the upgrader drop the body schema.
  if (version === '2.0') dropEmptyConsumes(working)
  // A wildcard-only `consumes` names no type for an object body to be sent as.
  if (version === '2.0') nameTypesOfStructuredBodies(working)
  // The upgrader drops `consumes`, so it is read from the source first.
  const consumes = readSwaggerConsumes(working)
  const document = record(upgrade(working, '3.1'))
  if (isOpenApi32(version)) downgradeOpenApi32(document, diagnostics)
  if (version === '2.0') {
    dropSwaggerOperationFields(document, diagnostics)
    moveBodyParameterReferences(document, diagnostics, consumes)
  }
  return document
}

/**
 * Bound, repair and validate the document every generator will read.
 * @param document - OpenAPI 3.1 document; repaired in place.
 * @param diagnostics - Receives canonical repair and conformance findings.
 * @param ledger - Conformance findings reported so far in this run.
 * @returns The number of component schemas.
 * @throws ArtifactWorkflowError when the document is unsafe, has an unusable
 * reference, a broken skeleton, or more paths or schemas than the limits.
 */
const finalizeDocument = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
  ledger: ConformanceLedger,
): number => {
  assertSafeDocument(document)
  repairCanonicalDocument(document, diagnostics)
  assertSafeReferences(document)
  checkConformance(document, diagnostics, ledger)
  reportOmittedFindings(diagnostics, ledger)
  const schemaCount = Object.keys(
    record(record(document.components).schemas),
  ).length
  if (
    Object.keys(record(document.paths)).length > artifactLimits.paths ||
    schemaCount > artifactLimits.schemas
  )
    throw workflowFailure(
      'SPECIFICATION_COUNT_LIMIT',
      'normalize',
      'Specification exceeds the configured path/schema limit.',
      undefined,
      413,
    )
  return schemaCount
}

/**
 * Build the canonical model for one uploaded specification.
 * @param input - Uploaded specification text or bytes.
 * @param imported - OpenAPI projection of a Postman collection; required when
 * the upload is a collection and, when present, used instead of the upgrade.
 * @returns The canonical document, its operation index, hashes and findings.
 * @throws ArtifactWorkflowError for any parse, version, reference, conformance
 * or limit rejection.
 */
export const buildCanonicalModel = (
  input: SpecificationInput,
  imported?: ImportedSpecification,
): CanonicalOpenApi => {
  const { source, document: parsed, format } = parseSpecificationInput(input)
  const { postman, version } = detectSourceVersion(parsed)
  const diagnostics: ArtifactDiagnostic[] = []
  const ledger = createConformanceLedger()
  const working = postman
    ? undefined
    : prepareSource(parsed, diagnostics, ledger)
  if (postman && !imported)
    throw workflowFailure(
      'POSTMAN_IMPORT_REQUIRED',
      'parse',
      'Provide the Postman adapter projection through the compatibility facade.',
    )
  const document =
    imported?.document ?? upgradeSource(record(working), version, diagnostics)
  if (imported) diagnostics.push(...imported.diagnostics)
  const schemaCount = finalizeDocument(document, diagnostics, ledger)
  const family = version === '2.0' ? 'swagger' : 'openapi'
  return {
    document,
    originalSource: source,
    sourceFormat: postman ? 'postman-collection' : `${family}-${format}`,
    sourceVersion: version,
    rawSha256: sha256(source),
    canonicalSha256: sha256(stableJson(document)),
    operations: extractOperations(document, diagnostics),
    schemaCount,
    webhookCount: Object.keys(record(document.webhooks)).length,
    diagnostics,
    provenance: {
      ...(imported ? { sourcePointers: imported.origins } : {}),
      trust: 'user_uploaded',
      contractCompleteness: postman ? 'inferred' : 'declared',
    },
  }
}
