/**
 * Reads the facts about one operation that the parsed `Operation` model does
 * not keep: where the operation and its request body sit in the source
 * contract, the media types of its success responses and the redirect
 * statuses it declares. `parameterEncodings.ts` and `multipartBinary.ts` read
 * parameters and body schemas through the same helpers, and
 * `requestTransport.ts` turns the results into options of the generated method.
 *
 * The source contract is plain JSON. Local `$ref` pointers are followed, at
 * most `maxReferenceHops` deep so a reference cycle ends; external references
 * are left alone. Every function is pure and synchronous.
 */
import type { OpenApi, Operation } from '../../openapi/index'
import type { ContractNode, ContractValue } from './operationContract.types'

/** Longest chain of `$ref` pointers followed before giving up. */
const maxReferenceHops = 16

/** Redirect statuses that carry a `Location`; 300 and 304 do not redirect. */
const redirectCodes = [301, 302, 303, 307, 308] as const

/**
 * Narrow a contract value to a JSON object.
 * @param value - Any value read from the contract.
 * @returns The value when it is an object, otherwise `undefined`.
 */
export const asNode = (
  value: ContractValue | undefined,
): ContractNode | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value
    : undefined

/**
 * View the parsed document as the plain JSON the contract readers take.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The same object under the `ContractNode` type.
 * @remarks
 * The cast relies on one invariant: the document is parsed JSON (or YAML read
 * as JSON), so every value in it is a string, number, boolean, null, array or
 * plain object. `OpenApi` types only the keys the parser knows, which is why
 * the two types do not overlap; the contract readers narrow every value they
 * read and never trust a key's declared type.
 */
export const contract = (openApi: OpenApi): ContractNode =>
  openApi as unknown as ContractNode

/**
 * Decode one token of a JSON pointer.
 * @param token - A `$ref` segment, possibly percent-encoded.
 * @returns The property name it stands for; a token whose percent-encoding
 * is malformed is used as written.
 */
const pointerToken = (token: string): string => {
  const unescaped = (text: string) =>
    text.replace(/~1/g, '/').replace(/~0/g, '~')
  try {
    return unescaped(decodeURIComponent(token))
  } catch {
    return unescaped(token)
  }
}

/**
 * Follow a local `$ref` to the object it names.
 * @param document - The whole source contract.
 * @param value - A value that may be an object or a `{ $ref }` pointer.
 * @param hops - References already followed for this lookup.
 * @returns The referenced object, the value itself when it is not a local
 * reference, or `undefined` when it is not an object or the chain is too long.
 */
export const resolveNode = (
  document: ContractNode,
  value: ContractValue | undefined,
  hops = 0,
): ContractNode | undefined => {
  const node = asNode(value)
  const reference = node?.$ref
  if (typeof reference !== 'string' || !reference.startsWith('#/')) return node
  if (hops >= maxReferenceHops) return undefined
  let target: ContractValue | undefined = document
  for (const token of reference.slice(2).split('/'))
    target = asNode(target)?.[pointerToken(token)]
  return resolveNode(document, target, hops + 1)
}

/**
 * Strip the parameters from a media type.
 * @param mediaType - A `Content-Type` style value, such as `text/plain; charset=utf-8`.
 * @returns The lower-case type and subtype, or an empty string.
 */
export const cleanMediaType = (mediaType: string | null | undefined): string =>
  (mediaType ?? '').split(';')[0]?.trim().toLowerCase() ?? ''

/**
 * Find the path item an operation belongs to.
 * @param document - The whole source contract.
 * @param operation - Parsed operation; its `path` is the key under `paths`.
 * @returns The path item, or `undefined` when the contract has none.
 */
export const pathItemNode = (
  document: ContractNode,
  operation: Operation,
): ContractNode | undefined =>
  resolveNode(document, asNode(document.paths)?.[operation.path])

/**
 * Find an operation as written in the contract.
 * @param document - The whole source contract.
 * @param operation - Parsed operation; its `path` and `method` locate the source.
 * @returns The operation object, or `undefined` when the contract has none.
 */
export const operationNode = (
  document: ContractNode,
  operation: Operation,
): ContractNode | undefined =>
  asNode(pathItemNode(document, operation)?.[operation.method.toLowerCase()])

/**
 * Find the media type object of the request body the parser chose.
 * @param document - The whole source contract.
 * @param operation - Parsed operation with its chosen body media type.
 * @returns The media type object, with its `schema` and `encoding`, if any.
 */
export const requestMediaNode = (
  document: ContractNode,
  operation: Operation,
): ContractNode | undefined => {
  const chosen = cleanMediaType(operation.parametersBody?.mediaType)
  const body = resolveNode(
    document,
    operationNode(document, operation)?.requestBody,
  )
  const [, media] =
    Object.entries(asNode(body?.content) ?? {}).find(
      ([mediaType]) => cleanMediaType(mediaType) === chosen,
    ) ?? []
  return asNode(media)
}

/**
 * List the media types an operation's success responses declare.
 * @param document - The whole source contract.
 * @param operation - Parsed operation; its responses say which statuses succeed.
 * @returns Media types in declared order, without duplicates. For a Swagger 2
 * document these are the `produces` of the operation or the document, when a
 * success response has a schema; such a document reaches the emitter
 * unconverted when the generator is called as a library.
 */
export const successMediaTypes = (
  document: ContractNode,
  operation: Operation,
): string[] => {
  const source = operationNode(document, operation)
  const declared = asNode(source?.responses)
  const success = operation.responses
    .filter((response) => response.responseTypes.includes('success'))
    .map((response) => {
      const code = String(response.code)
      return resolveNode(
        document,
        declared?.[code] ?? declared?.[code.toLowerCase()],
      )
    })
  const produces =
    typeof document.swagger === 'string' &&
    success.some((response) => response?.schema !== undefined)
      ? source?.produces ?? document.produces
      : undefined
  const mediaTypes = [
    ...success.flatMap((response) =>
      Object.keys(asNode(response?.content) ?? {}),
    ),
    ...(Array.isArray(produces) ? produces : []),
  ].flatMap((mediaType) => (typeof mediaType === 'string' ? [mediaType] : []))
  return [...new Set(mediaTypes)]
}

/**
 * List the redirect statuses an operation declares.
 * @param operation - Parsed operation with every declared response.
 * @returns The declared statuses among 301, 302, 303, 307 and 308, ascending;
 * a `3XX` range declares all of them.
 */
export const redirectStatuses = (operation: Operation): number[] =>
  redirectCodes.filter((code) =>
    operation.responses.some(
      (response) => response.code === code || response.code === '3XX',
    ),
  )
