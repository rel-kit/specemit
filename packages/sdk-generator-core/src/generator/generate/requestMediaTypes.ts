/**
 * Request media type facts that `oop.ts` writes into a generated method: the
 * `_requestContentType` option of a JSON body whose media type is not plain
 * `application/json`, and the TSDoc line that names the other media types an
 * operation accepts.
 *
 * The runtime sends `application/json` for a JSON body unless the method
 * passes `_requestContentType`, so a body declared as
 * `application/json-patch+json` (every Kubernetes PATCH) was sent with a type
 * the server refuses. The parser chooses one media type per operation
 * (`getRequestContent.ts`); the contract may list more, and a caller selects
 * another JSON type with a per-call `Content-Type` header. Everything here is pure
 * string work over the facts read by `operationContract.ts`.
 */
import type { Operation } from '../../openapi/index'
import {
  asNode,
  cleanMediaType,
  operationNode,
  resolveNode,
} from './operationContract'
import type { ContractNode } from './operationContract.types'

/**
 * List the media types an operation's request body declares.
 * @param document - The whole source contract.
 * @param operation - Parsed operation; its `path` and `method` locate the source.
 * @returns Media types as written, in declared order; empty without a body.
 */
export const requestMediaTypes = (
  document: ContractNode,
  operation: Operation,
): string[] => {
  const body = resolveNode(
    document,
    operationNode(document, operation)?.requestBody,
  )
  return Object.keys(asNode(body?.content) ?? {})
}

/**
 * Quote a media type as a TypeScript string literal.
 * @param value - Media type as the contract writes it.
 * @returns A single-quoted literal with backslashes and quotes escaped, the
 * same form `oop.ts` writes its other string literals in.
 */
const quote = (value: string): string =>
  `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/**
 * Tell whether the runtime serializes a body of this media type as JSON.
 * @param mediaType - Media type as written.
 * @returns True for `application/json`, `text/json` and every `+json` type.
 */
const isJson = (mediaType: string): boolean => {
  const type = cleanMediaType(mediaType)
  return (
    type === 'application/json' ||
    type === 'text/json' ||
    type.endsWith('+json')
  )
}

/**
 * Build the `_requestContentType` option of a JSON request body.
 * @param mediaType - Media type the parser chose for the body, as written; it
 * must be a JSON type.
 * @returns The option as one source line when the type is not
 * `application/json`, which the runtime already sends; otherwise `undefined`.
 */
export const jsonContentTypeOption = (
  mediaType: string | null | undefined,
): string | undefined =>
  mediaType && cleanMediaType(mediaType) !== 'application/json'
    ? `_requestContentType: ${quote(mediaType)},`
    : undefined

/**
 * Write media types as a prose list of code spans.
 * @param mediaTypes - Media types as written; at least one.
 * @returns The types in backticks, separated by commas.
 */
const spans = (mediaTypes: readonly string[]): string =>
  mediaTypes.map((mediaType) => `\`${mediaType}\``).join(', ')

/**
 * Describe the request media types of an operation that accepts several.
 * @param document - The whole source contract.
 * @param operation - Parsed operation with the media type the parser chose.
 * @returns One TSDoc line, or none when the body lists fewer than two types.
 * It names the type sent by default. A per-call `Content-Type` header is
 * offered only for the other JSON types of a JSON body, because the runtime
 * serializes those exactly like the default; a header alone would put a JSON
 * body under any other type (`application/xml`, `multipart/form-data`), so
 * those are only named as accepted by the API.
 */
export const requestMediaTypeComment = (
  document: ContractNode,
  operation: Operation,
): string[] => {
  const sent = operation.parametersBody?.mediaType
  // The any-type wildcard is not a type to list.
  const others = requestMediaTypes(document, operation).filter(
    (mediaType) =>
      mediaType !== sent && mediaType.split(';')[0]?.trim() !== '*/*',
  )
  if (!sent || others.length === 0) return []
  const same = isJson(sent) ? others.filter(isJson) : []
  const rest = others.filter((mediaType) => !same.includes(mediaType))
  const parts = [`Sends the request body as \`${sent}\`.`]
  if (same.length > 0)
    parts.push(
      `To send the same JSON body as ${spans(same)}, pass that \`Content-Type\` header in \`options.headers\`.`,
    )
  if (rest.length > 0)
    parts.push(
      `The API also accepts ${spans(rest)}, which this method does not produce.`,
    )
  return [parts.join(' ')]
}
