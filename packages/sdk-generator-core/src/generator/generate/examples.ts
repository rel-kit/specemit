import type {
  Dictionary,
  RawExample,
  RawExampleSource,
  RawMediaType,
  RawParameter,
  RawRequestBody,
  RawOperation,
  RawPathItem,
} from './examples.types'
import type {
  OpenApi,
  Operation,
  OperationParameter,
} from '../../openapi/index'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { getPathParameterNames } from '../../openapi/common/parser/pathParameters'
import { escapeComment } from '../../utils/core/escape'
import { collectDocsExamples } from '@specemit/sdk-generator-shared/generator/generate/docs/examples'
import {
  getSdkClassName,
  getSdkMethodPath,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { renderSdkUsageCall } from './sdkUsageSnippet'
import { operationExampleInput } from './exampleInput'
import type { ExampleContext, ExampleValues } from './exampleConformance.types'
import { contract } from './operationContract'
import type { ContractValue } from './operationContract.types'

/**
 * Operation methods used by SDK generation.
 */
const operationMethods = new Set([
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
])

/**
 * Test object under the SDK generation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/**
 * Resolve open api pointer according to the SDK generation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param ref - Reference identity carried from the source contract.
 * @returns The `unknown` result.
 */
const resolveOpenApiPointer = (
  openApi: OpenApi,
  ref: string | undefined,
): unknown => {
  if (!ref?.startsWith('#/')) {
    return undefined
  }

  return ref
    .slice(2)
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce<unknown>(
      (current, segment) => (isObject(current) ? current[segment] : undefined),
      openApi,
    )
}

/**
 * Resolve parameter according to the SDK generation contract.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `RawParameter` result.
 */
const resolveParameter = (
  openApi: OpenApi,
  parameter: RawParameter,
): RawParameter => {
  const resolved = resolveOpenApiPointer(openApi, parameter.$ref)
  if (!isObject(resolved)) {
    return parameter
  }

  const { $ref: _ref, ...overrides } = parameter
  return {
    ...(resolved as RawParameter),
    ...overrides,
  }
}

/**
 * Parameter key for SDK generation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `string` result.
 */
const parameterKey = (parameter: RawParameter): string =>
  `${parameter.in ?? ''}:${parameter.name ?? ''}`

/**
 * Merge operation parameters for SDK generation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operationPath - Source or generated operation path used for attribution and lookup.
 * @param pathParameters - Parameters inherited from the containing OpenAPI path item.
 * @param operationParameters - Parameters already assigned to this operation.
 * @returns The `RawParameter[]` result.
 */
const mergeOperationParameters = (
  openApi: OpenApi,
  operationPath: string,
  pathParameters: readonly RawParameter[],
  operationParameters: readonly RawParameter[],
): RawParameter[] => {
  const parametersByKey = new Map<string, RawParameter>()

  pathParameters.forEach((parameter) => {
    const resolvedParameter = resolveParameter(openApi, parameter)
    parametersByKey.set(parameterKey(resolvedParameter), resolvedParameter)
  })
  operationParameters.forEach((parameter) => {
    const resolvedParameter = resolveParameter(openApi, parameter)
    parametersByKey.set(parameterKey(resolvedParameter), resolvedParameter)
  })
  getPathParameterNames(operationPath).forEach((name) => {
    const key = `path:${name}`
    if (!parametersByKey.has(key)) {
      parametersByKey.set(key, {
        example: `${name}_example`,
        in: 'path',
        name,
        required: true,
        schema: {
          type: 'string',
        },
      })
    }
  })

  return [...parametersByKey.values()]
}

/**
 * Collect raw operations for SDK generation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `{ method: string; operation: RawOperation; path: string; }[]` result.
 */
const collectRawOperations = (
  openApi: OpenApi,
): {
  /**
   * Method retained by the SDK generation contract.
   */
  method: string

  /**
   * Operation retained by the SDK generation contract.
   */
  operation: RawOperation

  /**
   * Path retained by the SDK generation contract.
   */
  path: string
}[] => {
  const paths = (isObject(openApi.paths) ? openApi.paths : {}) as Dictionary<
    Record<string, unknown>
  >

  return Object.entries(paths).flatMap(([operationPath, pathItem]) => {
    const pathParameters = Array.isArray((pathItem as RawPathItem).parameters)
      ? (pathItem as RawPathItem).parameters ?? []
      : []

    return Object.entries(pathItem)
      .filter(
        ([method, value]) =>
          operationMethods.has(method.toLowerCase()) && isObject(value),
      )
      .map(([method, value]) => {
        const operation = value as RawOperation
        return {
          method: method.toUpperCase(),
          operation: {
            ...operation,
            parameters: mergeOperationParameters(
              openApi,
              operationPath,
              pathParameters,
              operation.parameters ?? [],
            ),
          },
          path: operationPath,
        }
      })
  })
}

/**
 * Collect examples for SDK generation.
 * @param source - Source data or source identity consumed by this operation.
 * @returns The `RawExample[]` result.
 */
const collectExamples = (
  source: RawExampleSource | undefined,
): RawExample[] => {
  if (!source) {
    return []
  }

  if (source.example !== undefined) {
    return [{ value: source.example }]
  }

  return Object.values(source.examples ?? {})
    .map((example) => ({
      summary: example.summary,
      value: example.value,
    }))
    .filter((example) => example.value !== undefined)
}

/**
 * Resolve raw operation from the supplied SDK generation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `RawOperation | undefined` result.
 */
const getRawOperation = (
  openApi: OpenApi | undefined,
  operation: Operation,
): RawOperation | undefined =>
  openApi
    ? collectRawOperations(openApi).find(
        (entry) =>
          entry.method === operation.method && entry.path === operation.path,
      )?.operation
    : undefined

/**
 * Resolve sdk example class name from the supplied SDK generation inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
export const getSdkExampleClassName = (
  openApi: OpenApi | Record<string, unknown> | undefined,
  config: Pick<SdkRenderOptions, 'name' | 'output'>,
): string => {
  const info = isObject(openApi?.info) ? openApi.info : undefined

  return getSdkClassName({
    configuredName: config.name,
    outputPath: config.output.path,
    title: typeof info?.title === 'string' ? info.title : undefined,
  })
}

/**
 * Raw parameter value for SDK generation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param rawOperation - Original operation definition before generator normalization.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `unknown` result.
 */
const rawParameterValue = (
  openApi: OpenApi | undefined,
  rawOperation: RawOperation | undefined,
  parameter: OperationParameter,
): unknown => {
  /**
   * Raw parameter for SDK generation.
   */
  const rawParameter = rawOperation?.parameters?.find(
    (candidate) =>
      candidate.name === parameter.prop && candidate.in === parameter.in,
  )
  return (
    collectDocsExamples(rawParameter, openApi, 'request')[0]?.value ??
    collectExamples(rawParameter)[0]?.value ??
    parameter.default
  )
}

/**
 * Request body example for SDK generation.
 * @param rawOperation - Original operation definition before generator normalization.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `RawExample | undefined` result.
 */
const requestBodyExample = (
  rawOperation: RawOperation | undefined,
  openApi: OpenApi | undefined,
): RawExample | undefined =>
  Object.values(rawOperation?.requestBody?.content ?? {})
    .flatMap((media) => collectDocsExamples(media, openApi, 'request'))
    .find((example) => example.value !== undefined)

/**
 * Fallback value for SDK generation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `unknown` result.
 */
const fallbackValue = (parameter: OperationParameter): unknown => {
  if (parameter.default !== undefined) {
    return parameter.default
  }

  switch (parameter.base) {
    case 'boolean':
      return true
    case 'number':
      return 1
    case 'string':
      return parameter.prop.includes('id')
        ? `${parameter.prop}_example`
        : 'example'
    default:
      return {}
  }
}

/**
 * Build the example context for one document.
 * @param openApi - OpenAPI document the schemas and sampled replacements come from; an absent document has no schemas, so values pass through unchanged.
 * @returns The contract view and sampler `exampleInput.ts` repairs values with.
 */
const exampleContext = (openApi: OpenApi | undefined): ExampleContext => ({
  document: openApi ? contract(openApi) : {},
  // The sampler builds its value from the contract's own JSON schemas, so the
  // result is plain JSON; `ContractValue` is that same set of values.
  resample: (schema) =>
    collectDocsExamples({ schema }, openApi, 'request')[0]?.value as
      | ContractValue
      | undefined,
})

/**
 * Build operation example comment while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string[]` result.
 */
export const createOperationExampleComment = ({
  openApi,
  operation,
}: {
  /**
   * Config retained by the SDK generation contract.
   */
  config: Pick<SdkRenderOptions, 'name' | 'output'>

  /**
   * Open api retained by the SDK generation contract.
   */
  openApi?: OpenApi | undefined

  /**
   * Operation retained by the SDK generation contract.
   */
  operation: Operation
}): string[] => {
  const rawOperation = getRawOperation(openApi, operation)
  const requestExample = requestBodyExample(rawOperation, openApi)
  const data: Record<string, unknown> = {}

  operation.parameters.forEach((parameter) => {
    const value =
      rawParameterValue(openApi, rawOperation, parameter) ??
      fallbackValue(parameter)
    data[parameter.name] = value
  })

  if (operation.parametersBody && requestExample) {
    data[operation.parametersBody.name] = requestExample.value
  }

  // Documented examples and sampled values are plain JSON read from the
  // contract, which is exactly what `ExampleValues` holds.
  const input = operationExampleInput(
    exampleContext(openApi),
    operation,
    data as ExampleValues,
  )
  const exampleLines = renderSdkUsageCall(
    getSdkMethodPath(operation),
    Object.keys(input).length ? [input] : [],
  )
  const summary = requestExample?.summary

  return [
    '@example',
    summary ? escapeComment(summary) : undefined,
    '```ts',
    ...exampleLines.map((line) => escapeComment(line)),
    '```',
  ].filter((line): line is string => Boolean(line))
}
