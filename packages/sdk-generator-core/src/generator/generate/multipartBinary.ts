/**
 * File fields of `multipart/form-data` request bodies. The contract declares
 * such a field as `type: string, format: binary`, which on its own would be
 * validated as text, so a caller could not pass a file. This module finds the
 * file fields of an operation's multipart body and rewrites the body's input
 * schema so each of them accepts a `Blob` or `File`, the SDK's base64 wrapper
 * `{ base64, filename, contentType }`, or a plain string as before. Arrays of
 * files are handled the same way, item by item. A field is a file when it is a
 * string (nullable or not) with `format: binary`, or an OpenAPI 3.1 schema
 * with `contentEncoding: binary` or a `contentMediaType` and no text encoding,
 * with or without `type`. A body composed with `allOf` is read as one object
 * with its members' properties merged.
 *
 * `oop.ts` uses `multipartBodySchema` for the `body` entry of the input
 * validator (the TypeScript input type is inferred from it) and
 * `multipartFileFields` to wrap those fields in `toBinaryPart` when the
 * generated method builds its request. `schemaEmitter.ts` emits the validator
 * for `binaryPartMarker`. The MCP target replaces binary strings with its own
 * wrapper schema before the SDK is generated; those fields are listed as file
 * fields too, and their schema is left alone. `multipartFields.ts` reads and
 * classifies the fields. Every function is pure.
 */
import type { Operation } from '../../openapi/index'
import { resolveNode } from './operationContract'
import type { ContractNode } from './operationContract.types'
import { isNullable, multipartFields } from './multipartFields'
import type { JsonObject } from './oop.types'

/** Schema keyword the validator emitter renders as a multipart file field. */
export const binaryPartMarker = 'x-specemit-binary-part'

/**
 * Build the schema of one file value.
 * @param declared - The field or item schema it replaces.
 * @returns `binaryPartMarker`, also accepting null when the declared schema does.
 */
const filePart = (declared: ContractNode | undefined): JsonObject =>
  isNullable(declared)
    ? { anyOf: [{ [binaryPartMarker]: true }, { type: 'null' }] }
    : { [binaryPartMarker]: true }

/**
 * List the multipart fields the generated method converts into file parts.
 * @param document - The whole source contract.
 * @param operation - Parsed operation with its chosen body media type.
 * @returns Field names in declared order; empty when the body has no file field.
 */
export const multipartFileFields = (
  document: ContractNode,
  operation: Operation,
): string[] =>
  multipartFields(document, operation).kinds.flatMap(([name, kind]) =>
    kind === 'data' ? [] : [name],
  )

/**
 * Rewrite a multipart body's input schema so its file fields accept files.
 * @param document - The whole source contract.
 * @param operation - Parsed operation with its chosen body media type.
 * @param projected - The body schema `oop.ts` would otherwise emit: an inline
 * object schema, or a `$ref` to a component.
 * @returns The schema with every binary field replaced by `binaryPartMarker`
 * (inside `items` for an array; null stays accepted where it was). A
 * referenced component is copied one level deep so only this operation's
 * input changes. A body composed with `allOf` becomes one object schema with
 * the merged properties and required names, because a member that still says
 * `string` would reject a file; other keywords of its members are not carried
 * over. The projected schema is returned untouched when no field is binary.
 */
export const multipartBodySchema = (
  document: ContractNode,
  operation: Operation,
  projected: JsonObject,
): JsonObject => {
  const fields = multipartFields(document, operation)
  const files = fields.kinds.filter(
    ([, kind]) => kind === 'file' || kind === 'files',
  )
  if (!fields.schema || !files.length) return projected
  // An inline body keeps its projected properties; a referenced or composed
  // one is rebuilt from the contract so the shared validator stays as it is.
  const inline = projected.properties
  const isInline =
    !fields.isComposed && typeof inline === 'object' && inline !== null
  const base: JsonObject = fields.isComposed
    ? { type: 'object', required: [...fields.required] }
    : isInline
      ? projected
      : fields.schema
  const properties: JsonObject = { ...(isInline ? inline : fields.properties) }
  for (const [name, kind] of files) {
    const declared = resolveNode(document, fields.properties[name])
    properties[name] =
      kind === 'file'
        ? filePart(declared)
        : {
            ...declared,
            items: filePart(resolveNode(document, declared?.items)),
          }
  }
  return { ...base, properties }
}
