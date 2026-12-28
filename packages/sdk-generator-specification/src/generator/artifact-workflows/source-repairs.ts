/**
 * Repairs applied to a copy of the uploaded document before it is validated
 * and upgraded. Two JSON Schema constructs that OpenAPI tooling rejects are
 * rewritten here so widely used contracts load:
 *
 * - `$schema` inside a nested schema (Vercel) is removed, because every schema
 *   is read with the document's own dialect.
 * - Draft 2019-09 `$recursiveAnchor` / `$recursiveRef: "#"` (OpenAI) become a
 *   plain `$ref` to the anchored schema, which keeps the recursion.
 *
 * Each repair is reported once through `repair-report.ts`. The functions
 * mutate the document they are given and never throw.
 */
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { visitContractObjects } from './contract-traversal'
import { createTally, noteRepair, reportRepair } from './repair-report'

/**
 * Remove recursive anchors and nested dialect declarations.
 * @param document - Working copy of the uploaded contract; mutated in place.
 * @param diagnostics - Receives the `$schema` removal finding.
 * @returns Pointers of the schemas that declared `$recursiveAnchor: true`, in
 * document order, so an enclosing schema precedes the schemas nested in it.
 */
const stripDialectKeywords = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): string[] => {
  const anchors: string[] = []
  const dialects = createTally()
  visitContractObjects(document, (node, pointer) => {
    if (pointer !== '' && typeof node.$schema === 'string') {
      delete node.$schema
      noteRepair(dialects, pointer)
    }
    if (node.$recursiveAnchor === true) anchors.push(pointer)
    if (typeof node.$recursiveAnchor === 'boolean') delete node.$recursiveAnchor
  })
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_SCHEMA_DIALECT_IGNORED',
      severity: 'info',
      message:
        'A `$schema` keyword inside a schema was removed; schemas are read with the dialect of the document.',
      dropped: true,
    },
    dialects,
  )
  return anchors
}

/**
 * Point each `$recursiveRef: "#"` at the outermost anchored schema around it.
 * @param document - Working copy of the uploaded contract; mutated in place.
 * @param anchors - Anchored schema pointers from `stripDialectKeywords`.
 * @param diagnostics - Receives the rewrite finding.
 * @returns Nothing. A recursive reference outside every anchored schema is
 * left as written and surfaces later as a conformance warning.
 */
const rewriteRecursiveReferences = (
  document: JsonObject,
  anchors: readonly string[],
  diagnostics: ArtifactDiagnostic[],
): void => {
  const rewrites = createTally()
  visitContractObjects(document, (node, pointer) => {
    if (node.$recursiveRef !== '#') return
    const anchor = anchors.find(
      (candidate) =>
        pointer === candidate || pointer.startsWith(`${candidate}/`),
    )
    if (anchor === undefined) return
    delete node.$recursiveRef
    node.$ref = `#${anchor}`
    noteRepair(rewrites, pointer)
  })
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_RECURSIVE_REF_REWRITTEN',
      severity: 'info',
      message:
        '`$recursiveAnchor` and `$recursiveRef` were rewritten to a `$ref` to the anchored schema.',
    },
    rewrites,
  )
}

/**
 * Rewrite JSON Schema constructs that would otherwise fail OpenAPI validation.
 * @param document - Working copy of the uploaded contract; mutated in place.
 * @param diagnostics - Receives one `info` finding per kind of repair applied.
 * @returns Nothing.
 */
export const repairSourceDocument = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const anchors = stripDialectKeywords(document, diagnostics)
  if (anchors.length > 0)
    rewriteRecursiveReferences(document, anchors, diagnostics)
}
