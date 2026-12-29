import camelCase from 'camelcase'

import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { OperationResponse } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { sanitizeNamespaceIdentifier } from './sanitize'

/**
 * Convert the input value to a correct operation (method) class name.
 * This will use the operation ID - if available - and otherwise fallback
 * on a generated name from the URL
 * @param url - Request or source URL evaluated under the existing boundary rules.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @param operationId - Stable operation identifier retained across rendering and documentation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
export const getOperationName = (
  url: string,
  method: string,
  operationId?: string,
  options?: Pick<ParserOptions, 'services'>,
): string => {
  if ((options?.services?.operationId ?? true) && operationId) {
    if (isOpaqueOperationId(operationId)) {
      const pathActionName = getPathActionOperationName(url)
      if (pathActionName) {
        return pathActionName
      }

      return getPathFallbackOperationName(url, method)
    }

    return camelCase(
      separateArticle(sanitizeNamespaceIdentifier(operationId).trim()),
    )
  }

  return getPathFallbackOperationName(url, method)
}

/**
 * Keep a lone capital `A` as its own word inside a camelCase identifier.
 * @param identifier - Identifier about to be converted with `camelCase`.
 * @returns The identifier with a separator around every capital `A` that
 * stands between a lower-case letter and a capitalized word.
 * @remarks
 * `camelCase` folds such an `A` into the next word, so `voidATransaction`
 * became `voidAtransaction`. The rule cannot tell the article from any other
 * lone `A`: it renames `getACallQueue` (was `getAcallQueue`) and equally
 * `getDnsARecord` (was `getDnsArecord`), for OpenAPI operation ids as well as
 * Postman request names. Runs of capitals (`getAPIKey`, `getHTTPResponse`)
 * and other single capitals are left to `camelCase` as before.
 */
const separateArticle = (identifier: string): string =>
  identifier.replace(/(?<=[a-z])A(?=[A-Z][a-z])/g, '-A-')

/**
 * Test opaque operation id under the openapi parsing contract.
 * @param operationId - Stable operation identifier retained across rendering and documentation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isOpaqueOperationId = (operationId: string): boolean => {
  const alphanumeric = operationId.replace(/[^a-z0-9]/gi, '')
  return alphanumeric.length >= 16 && /^[a-f0-9]+$/i.test(alphanumeric)
}

/**
 * Test meaningful static segment under the openapi parsing contract.
 * @param segment - Source or output path segment being normalized.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isMeaningfulStaticSegment = (segment: string): boolean => {
  const normalized = segment.toLocaleLowerCase('en-US')
  return (
    !segment.includes('{') &&
    !segment.includes('}') &&
    normalized !== 'api' &&
    normalized !== 'api-version' &&
    !/^v\d+$/.test(normalized)
  )
}

/**
 * Resolve path action operation name from the supplied openapi parsing inputs.
 * @param url - Request or source URL evaluated under the existing boundary rules.
 * @returns The `string | undefined` result.
 */
const getPathActionOperationName = (url: string): string | undefined => {
  const segment = url
    .split('/')
    .filter(Boolean)
    .filter(isMeaningfulStaticSegment)
    .at(-1)

  if (!segment) {
    return undefined
  }

  const name = camelCase(sanitizeNamespaceIdentifier(segment).trim())
  return name || undefined
}

/**
 * Resolve path fallback operation name from the supplied openapi parsing inputs.
 * @param url - Request or source URL evaluated under the existing boundary rules.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @returns The `string` result.
 */
const getPathFallbackOperationName = (url: string, method: string): string => {
  const urlWithoutPlaceholders = url
    .replace(/[^/]*?{api-version}.*?\//g, '')
    .replace(/{(.*?)}/g, 'by-$1')
    .replace(/\//g, '-')

  return camelCase(`${method}-${urlWithoutPlaceholders}`)
}

/**
 * Resolve operation response header from the supplied openapi parsing inputs.
 * @param operationResponses - Parsed response models for the selected operation.
 * @returns The `string | null` result.
 */
export const getOperationResponseHeader = (
  operationResponses: OperationResponse[],
): string | null => {
  /**
   * Header for openapi parsing.
   */
  const header = operationResponses.find(
    (operationResponses) => operationResponses.in === 'header',
  )
  if (header) {
    return header.name
  }
  return null
}

/**
 * Attempts to parse response status code from string into number.
 * @param value string status code from OpenAPI definition
 * @returns Parsed status code or null if invalid value
 */
export const parseResponseStatusCode = (
  value: string,
): OperationResponse['code'] | null => {
  if (value === 'default') {
    return 'default'
  }

  if (value === '1XX') {
    return '1XX'
  }

  if (value === '2XX') {
    return '2XX'
  }

  if (value === '3XX') {
    return '3XX'
  }

  if (value === '4XX') {
    return '4XX'
  }

  if (value === '5XX') {
    return '5XX'
  }

  if (/\d{3}/g.test(value)) {
    const code = Number.parseInt(value, 10)
    if (code >= 100 && code < 600) {
      return code
    }
  }

  return null
}

/**
 * Sorter by response status code for openapi parsing.
 * @param a - A supplied to this operation under its declared contract.
 * @param b - B supplied to this operation under its declared contract.
 * @returns The `0 | 1 | -1` result.
 */
export const sorterByResponseStatusCode = (
  a: OperationResponse,
  b: OperationResponse,
) => {
  if (a.code > b.code) {
    return 1
  }

  if (a.code < b.code) {
    return -1
  }

  return 0
}

/**
 * Test error status code under the openapi parsing contract.
 * @param code - Code supplied to this operation under its declared contract.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isErrorStatusCode = (code: OperationResponse['code']) =>
  code === '3XX' ||
  code === '4XX' ||
  code === '5XX' ||
  (typeof code === 'number' && code >= 300)

/**
 * Test success status code under the openapi parsing contract.
 * @param code - Code supplied to this operation under its declared contract.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isSuccessStatusCode = (code: OperationResponse['code']) =>
  code === '2XX' || (typeof code === 'number' && code >= 200 && code < 300)

/**
 * Detects whether default response is meant to be used
 * for error or success response.
 * @param response - Upstream response or parsed response model consumed at this stage.
 * @param responses - Declared response variants used for status, media and model selection.
 * @returns The `("error" | "success")[]` result.
 */
const inferDefaultResponseTypes = (
  response: OperationResponse,
  responses: OperationResponse[],
) => {
  let types: Array<'error' | 'success'> = []

  /**
   * Add response type for openapi parsing.
   * @param type - Type representation used by this parser, compiler or emitter stage.
   * @returns Completion after the synchronous state change or validation.
   */
  const addResponseType = (type: (typeof types)[number]) => {
    if (!types.includes(type)) {
      types = [...types, type]
    }
  }

  /**
   * Test success response under the openapi parsing contract.
   */
  const hasSuccessResponse = responses.some(({ code }) =>
    isSuccessStatusCode(code),
  )
  if (!hasSuccessResponse) {
    addResponseType('success')
  }

  const description = (response.description ?? '').toLocaleLowerCase()
  const $refs = response.$refs.join('|').toLocaleLowerCase()

  // must be in lowercase
  const errorKeywords = ['error', 'problem']
  const successKeywords = ['success']

  if (
    successKeywords.some(
      (keyword) => description.includes(keyword) || $refs.includes(keyword),
    )
  ) {
    addResponseType('success')
  }

  if (
    errorKeywords.some(
      (keyword) => description.includes(keyword) || $refs.includes(keyword),
    )
  ) {
    addResponseType('error')
  }

  if (!types.length) {
    addResponseType('error')
  }

  return types
}

/**
 * Tag response types for openapi parsing.
 * @param responses - Declared response variants used for status, media and model selection.
 * @returns The `OperationResponse[]` result.
 */
export const tagResponseTypes = (responses: OperationResponse[]) =>
  responses.map((response) => {
    const { code } = response
    if (code === 'default') {
      response.responseTypes = inferDefaultResponseTypes(response, responses)
    } else if (isSuccessStatusCode(code)) {
      response.responseTypes = ['success']
    } else if (isErrorStatusCode(code)) {
      response.responseTypes = ['error']
    }
    return response
  })
