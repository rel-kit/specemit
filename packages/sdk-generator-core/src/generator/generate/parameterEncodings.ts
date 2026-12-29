/**
 * Reads how the source contract serializes an operation's query parameters
 * (`style` and `explode` on the parameter) and the fields of a
 * form-urlencoded request body (the media type's `encoding` object), with the
 * OpenAPI defaults applied. `requestTransport.ts` emits the result as the
 * `_queryEncoding` and `_bodyEncoding` request options, which the generated
 * runtime's `serializeParameter` follows. Parameters and bodies are located
 * through `operationContract.ts`, so `$ref` parameters are resolved. Every
 * function is pure and synchronous.
 */
import type { Operation, OperationParameter } from '../../openapi/index'
import {
  asNode,
  cleanMediaType,
  operationNode,
  pathItemNode,
  requestMediaNode,
  resolveNode,
} from './operationContract'
import type {
  ContractNode,
  EncodingMap,
  ParameterEncoding,
} from './operationContract.types'

/**
 * Apply the OpenAPI defaults to a declared `style` and `explode`.
 * @param source - A parameter object or one entry of a media type's `encoding`.
 * @returns The style, `form` when absent, and its explode flag, which defaults
 * to true for `form` and false for every other style.
 */
const encodingOf = (source: ContractNode | undefined): ParameterEncoding => {
  const style = typeof source?.style === 'string' ? source.style : 'form'
  return {
    style,
    explode:
      typeof source?.explode === 'boolean' ? source.explode : style === 'form',
  }
}

/**
 * Tell whether a parameter can only hold one plain value.
 * @param parameter - Parsed parameter model.
 * @returns True for a string, number or boolean, including enums of them.
 */
const isScalar = (parameter: OperationParameter): boolean =>
  (parameter.export === 'generic' || parameter.export === 'enum') &&
  ['string', 'number', 'boolean'].includes(parameter.base)

/**
 * Find a parameter as written in the contract.
 * @param document - The whole source contract.
 * @param operation - Parsed operation the parameter belongs to.
 * @param wireName - The parameter's `name` in the contract, which is the
 * parsed model's `prop`; its `name` is the camel-cased input key.
 * @param location - The parameter's `in`: `query`, `path`, `header` or `cookie`.
 * @returns The parameter object with `$ref` resolved. The operation's own
 * declaration overrides the path item's; `undefined` when neither has one.
 */
export const declaredParameter = (
  document: ContractNode,
  operation: Operation,
  wireName: string,
  location: string,
): ContractNode | undefined =>
  [
    pathItemNode(document, operation)?.parameters,
    operationNode(document, operation)?.parameters,
  ]
    .flatMap((parameters) => (Array.isArray(parameters) ? parameters : []))
    .map((parameter) => resolveNode(document, parameter))
    .filter(
      (candidate) => candidate?.name === wireName && candidate?.in === location,
    )
    .at(-1)

/**
 * Read how the contract serializes an operation's query parameters.
 * @param document - The whole source contract.
 * @param operation - Parsed operation with its query parameters.
 * @returns One entry per query parameter that can hold an array or object, or
 * that departs from `form` with `explode: true`, keyed by the name on the wire.
 */
export const queryEncodings = (
  document: ContractNode,
  operation: Operation,
): EncodingMap => {
  const entries = operation.parametersQuery.flatMap((parameter) => {
    const encoding = encodingOf(
      declaredParameter(document, operation, parameter.prop, 'query'),
    )
    const isDefault = encoding.style === 'form' && encoding.explode
    return isDefault && isScalar(parameter)
      ? []
      : [[parameter.prop, encoding] as const]
  })
  return Object.fromEntries(entries)
}

/**
 * Read the `encoding` object of a form-urlencoded request body.
 * @param document - The whole source contract.
 * @param operation - Parsed operation with its chosen body media type.
 * @returns One entry per field whose encoding declares `style` or `explode`;
 * empty for any other media type.
 */
export const formBodyEncodings = (
  document: ContractNode,
  operation: Operation,
): EncodingMap => {
  if (
    cleanMediaType(operation.parametersBody?.mediaType) !==
    'application/x-www-form-urlencoded'
  )
    return {}
  const encoding = asNode(requestMediaNode(document, operation)?.encoding)
  const entries = Object.entries(encoding ?? {}).flatMap(([field, value]) => {
    const source = asNode(value)
    return source?.style === undefined && source?.explode === undefined
      ? []
      : [[field, encodingOf(source)] as const]
  })
  return Object.fromEntries(entries)
}
