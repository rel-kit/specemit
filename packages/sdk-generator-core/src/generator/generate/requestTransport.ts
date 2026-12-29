/**
 * Request options and method parts that `oop.ts` adds to every generated
 * operation method so the runtime in `core/request.ts` can follow the
 * contract: `_queryEncoding` and `_bodyEncoding` (declared `style`/`explode`),
 * `_accept` (the operation's success media types), `redirect` (the caller's
 * per-call mode) and `_redirectStatuses` (3xx statuses the operation declares).
 * An operation that declares a redirect also gets two overload signatures and
 * a guard, so a call made with `redirect: 'manual'` is typed as returning
 * either the response or a `RedirectResult`.
 *
 * Everything here is pure string work over facts read by
 * `operationContract.ts` and `parameterEncodings.ts`; the emitted text is the
 * same for every HTTP client variant.
 */
import type { Operation } from '../../openapi/index'
import {
  cleanMediaType,
  redirectStatuses,
  successMediaTypes,
} from './operationContract'
import type { ContractNode, EncodingMap } from './operationContract.types'
import { formBodyEncodings, queryEncodings } from './parameterEncodings'
import type {
  MethodSignature,
  RedirectMethodParts,
} from './requestTransport.types'

/**
 * Tell whether a media type carries JSON.
 * @param mediaType - Declared media type, possibly with parameters.
 * @returns True for `application/json`, `text/json` and `+json` types.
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
 * Build the `Accept` header value for an operation.
 * @param mediaTypes - Success media types in declared order.
 * @returns `application/json` first, then other JSON types, then the rest,
 * ranked without their parameters (`application/json; charset=utf-8` is
 * JSON); every type is acceptable when none is declared.
 */
export const acceptHeader = (mediaTypes: readonly string[]): string => {
  const rank = (mediaType: string): number => {
    if (cleanMediaType(mediaType) === 'application/json') return 0
    return isJson(mediaType) ? 1 : 2
  }
  const ordered = [0, 1, 2].flatMap((position) =>
    mediaTypes.filter((mediaType) => rank(mediaType) === position),
  )
  return ordered.length ? ordered.join(', ') : '*/*'
}

/**
 * Render an encoding map as a request option.
 * @param option - Option name, `_queryEncoding` or `_bodyEncoding`.
 * @param encodings - Encodings by wire name.
 * @returns The option as source lines, or none when the map is empty.
 */
const encodingOption = (option: string, encodings: EncodingMap): string[] => {
  const entries = Object.entries(encodings).map(
    ([name, { explode, style }]) =>
      `  ${JSON.stringify(name)}: { style: ${JSON.stringify(style).replace(/"/g, "'")}, explode: ${String(explode)} },`,
  )
  return entries.length ? [`${option}: {`, ...entries, '},'] : []
}

/**
 * Build the transport options of one generated method.
 * @param document - The whole source contract.
 * @param operation - Parsed operation the method calls.
 * @returns Source lines for the request options object, each ending in a comma.
 */
export const transportOptionLines = (
  document: ContractNode,
  operation: Operation,
): string[] => {
  const accept = acceptHeader(successMediaTypes(document, operation))
  const redirects = redirectStatuses(operation)
  return [
    ...encodingOption('_queryEncoding', queryEncodings(document, operation)),
    ...encodingOption('_bodyEncoding', formBodyEncodings(document, operation)),
    `_accept: '${accept.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}',`,
    'redirect: options.redirect,',
    ...(redirects.length
      ? [`_redirectStatuses: [${redirects.join(', ')}],`]
      : []),
  ]
}

/**
 * Build the method parts that depend on declared redirects.
 * @param operation - Parsed operation the method calls.
 * @param signature - The method's name and its input and response type names.
 * @returns The return type of the implementation, plus overload signatures and
 * a guard statement when the operation declares a redirect; without one the
 * method keeps its single signature.
 */
export const redirectMethodParts = (
  operation: Operation,
  signature: MethodSignature,
): RedirectMethodParts => {
  const { input, inputRequired, name, response } = signature
  if (!redirectStatuses(operation).length)
    return { overloads: [], returnType: response }
  const returnType = `${response} | RedirectResult`
  return {
    overloads: [
      `${name}(input: ${input}, options: RequestOptions & { redirect: 'manual' }): Promise<${returnType}>;`,
      `${name}(input${inputRequired ? '' : '?'}: ${input}, options?: RequestOptions): Promise<${response}>;`,
    ],
    returnType,
    guard: '  if (this.isRedirectResult(response)) return response;\n',
  }
}
