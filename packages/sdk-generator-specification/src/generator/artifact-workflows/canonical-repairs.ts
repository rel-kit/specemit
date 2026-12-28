/**
 * Repairs applied to the upgraded OpenAPI 3.1 document before it is validated
 * and indexed. They undo constructs the upgrader leaves behind or that the
 * generators cannot read:
 *
 * - Swagger 2.0 operation-level `schemes`, `produces` and `consumes`
 *   (Kubernetes), which have no place on a 3.1 operation.
 * - A parameter whose `example` was turned into a schema-style `examples`
 *   array because its component key is `schema` (DigitalOcean).
 * - Draft-04 tuple typing, `items: [a, b]` (Slack), which 2020-12 spells
 *   `prefixItems: [a, b]` with `additionalItems` renamed to `items`.
 *
 * Each repair is reported once through `repair-report.ts`. The functions
 * mutate the document they are given and never throw.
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
import { operationMethods } from './operation-projection'
import { createTally, noteRepair, reportRepair } from './repair-report'
import type { RepairTally } from './specification.types'

/** Swagger 2.0 operation fields with no OpenAPI 3.1 counterpart. */
const swaggerOperationFields = ['schemes', 'produces', 'consumes'] as const

/**
 * Remove Swagger 2.0 transport fields that survived the upgrade.
 * @param document - Upgraded document; mutated in place.
 * @param diagnostics - Receives the removal finding.
 * @returns Nothing.
 */
export const dropSwaggerOperationFields = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const dropped = createTally()
  for (const [route, pathItem] of Object.entries(record(document.paths))) {
    for (const method of operationMethods) {
      const operation = record(pathItem)[method]
      if (!isRecord(operation)) continue
      const present = swaggerOperationFields.filter((key) => key in operation)
      for (const key of present) delete operation[key]
      if (present.length > 0)
        noteRepair(dropped, `/paths/${pointerToken(route)}/${method}`)
    }
  }
  reportRepair(
    diagnostics,
    {
      code: 'SWAGGER_OPERATION_FIELDS_DROPPED',
      severity: 'info',
      message:
        'Swagger 2.0 operation-level `schemes`, `produces` and `consumes` were removed after the upgrade; servers and media types come from the upgraded operation.',
      dropped: true,
    },
    dropped,
  )
}

/**
 * Turn a parameter's schema-style `examples` array back into `example`.
 * @param node - Contract object under inspection; mutated when it is a
 * Parameter Object (string `in` and `name`) holding an `examples` array.
 * @param pointer - JSON Pointer of `node`.
 * @param tally - Counts the parameters that were repaired.
 * @returns Nothing.
 */
const restoreParameterExample = (
  node: JsonObject,
  pointer: string,
  tally: RepairTally,
): void => {
  if (typeof node.in !== 'string' || typeof node.name !== 'string') return
  if (!Array.isArray(node.examples)) return
  if (node.example === undefined && node.examples.length > 0)
    node.example = node.examples[0]
  delete node.examples
  noteRepair(tally, pointer)
}

/**
 * Rewrite draft-04 tuple typing as 2020-12 `prefixItems`.
 * @param node - Contract object under inspection; mutated when its `items`
 * is an array. `additionalItems` becomes `items`, and an absent
 * `additionalItems` leaves further elements unconstrained, as in draft-04.
 * @param pointer - JSON Pointer of `node`.
 * @param tally - Counts the schemas that were rewritten.
 * @returns Nothing.
 */
const normalizeTupleItems = (
  node: JsonObject,
  pointer: string,
  tally: RepairTally,
): void => {
  const positional = node.items
  if (!Array.isArray(positional) || node.prefixItems !== undefined) return
  delete node.items
  // 2020-12 requires at least one entry; an empty tuple constrains nothing.
  if (positional.length > 0) node.prefixItems = positional
  if (node.additionalItems !== undefined) {
    node.items = node.additionalItems
    delete node.additionalItems
  }
  noteRepair(tally, pointer)
}

/**
 * Repair parameter examples and tuple schemas across the whole document.
 * @param document - Upgraded document; mutated in place.
 * @param diagnostics - Receives one `info` finding per kind of repair applied.
 * @returns Nothing.
 */
export const repairCanonicalDocument = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const examples = createTally()
  const tuples = createTally()
  visitContractObjects(document, (node, pointer) => {
    restoreParameterExample(node, pointer, examples)
    normalizeTupleItems(node, pointer, tuples)
  })
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_PARAMETER_EXAMPLE_RESTORED',
      severity: 'info',
      message:
        'A parameter carried a schema-style `examples` array; its first entry was kept as `example`.',
    },
    examples,
  )
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_TUPLE_ITEMS_NORMALIZED',
      severity: 'info',
      message:
        'Array-form `items` (draft-04 tuple typing) was rewritten to `prefixItems`, with `additionalItems` as `items`.',
    },
    tuples,
  )
}
