/**
 * Reads the fields of an operation's `multipart/form-data` request body from
 * the source contract and says which of them hold files, for
 * `multipartBinary.ts`. A field is a file when it is a string (nullable or
 * not) with `format: binary`, or an OpenAPI 3.1 schema with
 * `contentEncoding: binary` or a `contentMediaType` and no text encoding,
 * with or without `type`. A body composed with `allOf` is read as one object:
 * the properties and required names of its members are merged, at most
 * `maxCompositionDepth` levels deep. Every function is pure and synchronous.
 */
import type { Operation } from '../../openapi/index'
import {
  asNode,
  cleanMediaType,
  requestMediaNode,
  resolveNode,
} from './operationContract'
import type {
  ContractNode,
  ContractValue,
  MultipartFieldKind,
  MultipartFields,
} from './operationContract.types'

/** Schema keyword the MCP target puts on its base64 wrapper object. */
const wrapperMarker = 'x-specemit-binary'

/** Deepest `allOf` nesting read when merging a composed body. */
const maxCompositionDepth = 8

/**
 * List the `type` names a schema declares.
 * @param schema - A resolved schema.
 * @returns The names from a string or an OpenAPI 3.1 array `type`; empty when absent.
 */
const typeNames = (schema: ContractNode): string[] =>
  [schema.type]
    .flat()
    .flatMap((name) => (typeof name === 'string' ? [name] : []))

/**
 * Tell whether a schema describes raw bytes.
 * @param schema - A resolved property or array item schema.
 * @returns True for a string, a nullable string or an untyped schema that has
 * `format: binary`, `contentEncoding: binary`, or a `contentMediaType`
 * without a text encoding such as base64.
 */
const isBinaryString = (schema: ContractNode | undefined): boolean => {
  if (!schema) return false
  const types = typeNames(schema)
  const isStringLike = types.every(
    (name) => name === 'string' || name === 'null',
  )
  const isBytes =
    schema.format === 'binary' ||
    schema.contentEncoding === 'binary' ||
    (typeof schema.contentMediaType === 'string' &&
      schema.contentEncoding === undefined)
  return isStringLike && isBytes && (types.includes('string') || !types.length)
}

/**
 * Tell whether a schema also accepts null.
 * @param schema - A resolved schema.
 * @returns True for OpenAPI 3.0 `nullable: true` and a 3.1 `type` listing `null`.
 */
export const isNullable = (schema: ContractNode | undefined): boolean =>
  schema?.nullable === true || (!!schema && typeNames(schema).includes('null'))

/**
 * Classify one field of a multipart body.
 * @param document - The whole source contract, for `$ref` lookups.
 * @param field - The field's schema as written, possibly a reference.
 * @returns `file` or `files` for binary strings, `wrapper` for the MCP
 * target's base64 object (alone or in an array), otherwise `data`.
 */
const fieldKind = (
  document: ContractNode,
  field: ContractValue | undefined,
): MultipartFieldKind => {
  const schema = resolveNode(document, field)
  const items = resolveNode(document, schema?.items)
  if (schema?.[wrapperMarker] === true || items?.[wrapperMarker] === true)
    return 'wrapper'
  if (isBinaryString(schema)) return 'file'
  return typeNames(schema ?? {}).includes('array') && isBinaryString(items)
    ? 'files'
    : 'data'
}

/**
 * Collect the object schemas a body is made of.
 * @param document - The whole source contract, for `$ref` lookups.
 * @param schema - The body schema or one `allOf` member, possibly a reference.
 * @param depth - `allOf` levels already entered.
 * @returns The schema followed by its `allOf` members, depth first; nesting
 * beyond `maxCompositionDepth` is not read.
 */
const composedParts = (
  document: ContractNode,
  schema: ContractValue | undefined,
  depth = 0,
): ContractNode[] => {
  const node = resolveNode(document, schema)
  if (!node || depth > maxCompositionDepth) return []
  const members = Array.isArray(node.allOf) ? node.allOf : []
  return [
    node,
    ...members.flatMap((member) => composedParts(document, member, depth + 1)),
  ]
}

/**
 * Read the declared fields of an operation's multipart body.
 * @param document - The whole source contract.
 * @param operation - Parsed operation with its chosen body media type.
 * @returns The body's schema with its properties and required names merged
 * across `allOf` members (a later member wins a name clash), and the kind of
 * each property; no fields for another media type.
 */
export const multipartFields = (
  document: ContractNode,
  operation: Operation,
): MultipartFields => {
  const isMultipart =
    cleanMediaType(operation.parametersBody?.mediaType) ===
    'multipart/form-data'
  const schema = isMultipart
    ? resolveNode(document, requestMediaNode(document, operation)?.schema)
    : undefined
  const parts = composedParts(document, schema)
  const properties: ContractNode = Object.assign(
    {},
    ...parts.map((part) => asNode(part.properties) ?? {}),
  )
  const required = parts.flatMap((part) =>
    Array.isArray(part.required)
      ? part.required.flatMap((name) =>
          typeof name === 'string' ? [name] : [],
        )
      : [],
  )
  return {
    schema,
    properties,
    required: [...new Set(required)],
    kinds: Object.entries(properties).map(
      ([name, field]) => [name, fieldKind(document, field)] as const,
    ),
    isComposed: parts.length > 1,
  }
}
