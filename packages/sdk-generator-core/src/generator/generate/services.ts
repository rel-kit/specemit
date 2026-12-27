import type { OnNode, OnImport } from './services.types'
import camelcase from 'camelcase'

import {
  type ClassElement,
  type Comments,
  compiler,
  type FunctionParameter,
  type Node,
  TypeScriptFile,
} from '../compiler/index'
import type { ObjectValue } from '../compiler/types'
import type {
  Model,
  OpenApi,
  Operation,
  OperationParameter,
  Service,
} from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { isStandaloneClient } from '@specemit/sdk-generator-shared/utils/core/config'
import { escapeComment, escapeName } from '../../utils/core/escape'
import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'
import { transformServiceName } from '../../utils/core/transform'
import { setUniqueTypeName } from '../../utils/core/type'
import { unique } from '../../utils/core/unique'
import { createOperationExampleComment } from './examples'
import { toIdentifier } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'

/**
 * Escape template text for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const escapeTemplateText = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')

/**
 * Quote for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const quote = (value: string): string =>
  `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/**
 * Parameter identifier for SDK generation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `string` result.
 */
const parameterIdentifier = (parameter: OperationParameter): string =>
  toIdentifier(parameter.name, parameter.prop || 'parameter')

/**
 * Data property access for SDK generation.
 * @param source - Source data or source identity consumed by this operation.
 * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
 * @returns The `string` result.
 */
const dataPropertyAccess = (
  source: string,
  parameter: OperationParameter,
): string => `${source}[${quote(parameter.name)}]`

/**
 * Path encoder for SDK generation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
const pathEncoder = (
  config: Pick<SdkRenderOptions, 'client' | 'name'>,
): string => {
  if (isStandaloneClient(config)) {
    return 'encodeURIComponent'
  }

  if (config.name) {
    return '(this.httpRequest.config.ENCODE_PATH ?? encodeURIComponent)'
  }

  return '(OpenAPI.ENCODE_PATH ?? encodeURIComponent)'
}

/**
 * Encode path value for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
const encodePathValue = (
  value: string,
  config: Pick<SdkRenderOptions, 'client' | 'name'>,
): string => `${pathEncoder(config)}(String(${value}))`

/**
 * Path template literal for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
const pathTemplateLiteral = ({
  parameters,
  path,
  valueForParameter,
}: {
  /**
   * Parameters retained by the SDK generation contract.
   */
  parameters: readonly OperationParameter[]

  /**
   * Path retained by the SDK generation contract.
   */
  path: string

  /**
   * Value for parameter for SDK generation.
   * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
   * @returns The `string` result.
   */
  valueForParameter: (parameter: OperationParameter) => string
}): string => {
  const parametersByProp = new Map(
    parameters.map((parameter) => [parameter.prop, parameter]),
  )
  const placeholder = /{([^}]+)}/g
  let cursor = 0
  let hasPathParameter = false
  let result = ''

  for (const match of path.matchAll(placeholder)) {
    const [raw, name] = match
    const index = match.index ?? 0
    const parameter = name ? parametersByProp.get(name) : undefined

    result += escapeTemplateText(path.slice(cursor, index))
    result += parameter
      ? `\${${valueForParameter(parameter)}}`
      : escapeTemplateText(raw)
    hasPathParameter = hasPathParameter || Boolean(parameter)
    cursor = index + raw.length
  }

  result += escapeTemplateText(path.slice(cursor))

  return hasPathParameter ? `\`${result}\`` : path
}

/**
 * Build import while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const generateImport = ({
  meta,
  onImport,
  ...setUniqueTypeNameArgs
}: Pick<Parameters<typeof setUniqueTypeName>[0], 'client' | 'nameTransformer'> &
  Pick<Model, 'meta'> & {
    /**
     * On import retained by the SDK generation contract.
     */
    onImport: OnImport
  }) => {
  // generate imports only for top-level models
  if (!meta) {
    return
  }

  const { name } = setUniqueTypeName({ meta, ...setUniqueTypeNameArgs })
  if (name) {
    onImport(name)
  }
}

/**
 * Model response transformer type name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
export const modelResponseTransformerTypeName = (name: string) =>
  `${name}ModelResponseTransformer`

/**
 * Operation data type name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
export const operationDataTypeName = (name: string) =>
  `${camelcase(name, { pascalCase: true })}Data`

/**
 * Operation error type name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
export const operationErrorTypeName = (name: string) =>
  `${camelcase(name, { pascalCase: true })}Error`

// operation response type ends with "Response", it's enough to append "Transformer"
/**
 * Operation response transformer type name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
export const operationResponseTransformerTypeName = (name: string) =>
  `${name}Transformer`

/**
 * Operation response type name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
export const operationResponseTypeName = (name: string) =>
  `${camelcase(name, { pascalCase: true })}Response`

/**
 * Operation type meta for SDK generation.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `{ $ref: string; name: string; }` result.
 */
export const operationTypeMeta = (
  operation: Pick<Operation, 'method' | 'name' | 'path'>,
) => ({
  $ref: `${operation.method} ${operation.path}`,
  name: operation.name,
})

/**
 * To operation param type for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `FunctionParameter[]` result.
 */
const toOperationParamType = (
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'services' | 'useOptions'>,
  operation: Operation,
): FunctionParameter[] => {
  const { name: importedType } = setUniqueTypeName({
    client,
    meta: operationTypeMeta(operation),
    nameTransformer: operationDataTypeName,
  })

  /**
   * Test required under the SDK generation contract.
   */
  const isRequired = operation.parameters.some(
    (parameter) => parameter.isRequired,
  )

  if (isStandaloneClient(config)) {
    return [
      {
        isRequired,
        name: 'options',
        type: importedType ? `Options<${importedType}>` : 'Options',
      },
    ]
  }

  if (!operation.parameters.length) {
    return []
  }

  /**
   * Resolve default printable from the supplied SDK generation inputs.
   * @param p - P supplied to this operation under its declared contract.
   * @returns The `string | undefined` result.
   */
  const getDefaultPrintable = (
    p: OperationParameter | Model,
  ): string | undefined => {
    if (p.default === undefined) {
      return undefined
    }
    return JSON.stringify(p.default, null, 4)
  }

  // legacy configuration
  if (!config.useOptions) {
    return operation.parameters.map((p) => {
      const typePath = `${importedType}['${p.name}']`
      return {
        default: p?.default,
        isRequired:
          (!p.isRequired && !getDefaultPrintable(p) ? '?' : '') === '',
        name: parameterIdentifier(p),
        type: typePath,
      }
    })
  }

  return [
    {
      default: isRequired ? undefined : {},
      name: 'data',
      type: importedType,
    },
  ]
}

/**
 * To operation return type for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `TypeNode` result.
 */
const toOperationReturnType = (
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'services' | 'useOptions'>,
  operation: Operation,
) => {
  let returnType = compiler.typedef.basic('void')

  /**
   * Success responses for SDK generation.
   */
  const successResponses = operation.responses.filter((response) =>
    response.responseTypes.includes('success'),
  )

  // TODO: we should return nothing when successes don't exist
  // can't remove this logic without removing request/name config
  // as it complicates things
  if (successResponses.length) {
    const { name: importedType } = setUniqueTypeName({
      client,
      meta: operationTypeMeta(operation),
      nameTransformer: operationResponseTypeName,
    })
    returnType = compiler.typedef.union([importedType])
  }

  if (config.useOptions && config.services.response === 'response') {
    returnType = compiler.typedef.basic('ApiResult', [returnType])
  }

  if (config.client.name === 'angular') {
    returnType = compiler.typedef.basic('Observable', [returnType])
  } else {
    returnType = compiler.typedef.basic('CancelablePromise', [returnType])
  }

  return returnType
}

/**
 * To operation comment for SDK generation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `Comments` result.
 */
const toOperationComment = (
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'output' | 'useOptions'>,
  operation: Operation,
  openApi?: OpenApi | undefined,
): Comments => {
  if (isStandaloneClient(config)) {
    const comment = [
      operation.deprecated && '@deprecated',
      operation.summary && escapeComment(operation.summary),
      operation.description && escapeComment(operation.description),
    ]
    return comment
  }

  let params: string[] = []

  if (operation.parameters.length) {
    if (config.useOptions) {
      params = [
        '@param data The data for the request.',
        ...operation.parameters.map(
          (parameter) =>
            `@param data.${parameter.name} ${parameter.description ? escapeComment(parameter.description) : ''}`,
        ),
      ]
    } else {
      params = operation.parameters.map(
        (parameter) =>
          `@param ${parameter.name} ${parameter.description ? escapeComment(parameter.description) : ''}`,
      )
    }
  }

  /**
   * Success responses for SDK generation.
   */
  const successResponses = operation.responses.filter((response) =>
    response.responseTypes.includes('success'),
  )

  const comment = [
    operation.deprecated && '@deprecated',
    operation.summary && escapeComment(operation.summary),
    operation.description && escapeComment(operation.description),
    ...params,
    ...successResponses.map(
      (response) =>
        `@returns ${response.type} ${response.description ? escapeComment(response.description) : ''}`,
    ),
    '@throws ApiError',
    ...createOperationExampleComment({ config, openApi, operation }),
  ]
  return comment
}

/**
 * To request options for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param onImport - Callback invoked for each import encountered by the transformation.
 * @param onClientImport - Callback collecting references to generated client types.
 * @returns The `ObjectLiteralExpression` result.
 */
const toRequestOptions = (
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'useOptions'>,
  operation: Operation,
  onImport: OnImport,
  onClientImport: OnImport | undefined,
) => {
  const operationName = operationResponseTypeName(operation.name)
  const { name: responseTransformerName } = setUniqueTypeName({
    client,
    meta: {
      $ref: `transformers/${operationName}`,
      name: operationName,
    },
    nameTransformer: operationResponseTransformerTypeName,
  })

  if (responseTransformerName) {
    onImport(responseTransformerName)
  }

  if (isStandaloneClient(config)) {
    let obj: ObjectValue[] = [
      {
        spread: 'options',
      },
    ]

    /**
     * Body parameters for SDK generation.
     */
    const bodyParameters = operation.parameters.filter(
      (parameter) => parameter.in === 'body' || parameter.in === 'formData',
    )
    const contents = bodyParameters
      .map((parameter) => parameter.mediaType)
      .filter(Boolean)
      .filter(unique)
    if (contents.length === 1) {
      if (contents[0] === 'multipart/form-data') {
        obj = [
          ...obj,
          {
            spread: 'formDataBodySerializer',
          },
          // no need for Content-Type header, browser will set it automatically
        ]
        onClientImport?.('formDataBodySerializer')
      }

      if (contents[0] === 'application/x-www-form-urlencoded') {
        obj = [
          ...obj,
          {
            spread: 'urlSearchParamsBodySerializer',
          },
          {
            key: 'headers',
            value: {
              'Content-Type': contents[0],
            },
          },
        ]
        onClientImport?.('urlSearchParamsBodySerializer')
      }
    }

    // TODO: set parseAs to skip inference if every result has the same
    // content type. currently impossible because successes do not contain
    // header information

    obj = [
      ...obj,
      {
        key: 'url',
        value: pathTemplateLiteral({
          parameters: operation.parametersPath,
          path: operation.path,
          /**
           * Value for parameter for SDK generation.
           * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
           * @returns The `string` result.
           */
          valueForParameter: (parameter) =>
            encodePathValue(dataPropertyAccess('options', parameter), config),
        }),
      },
    ]

    if (responseTransformerName) {
      obj = [
        ...obj,
        {
          key: 'responseTransformer',
          value: responseTransformerName,
        },
      ]
    }

    return compiler.types.object({
      identifiers: [
        'responseTransformer',
        ...(operation.parametersPath.length ? ['url'] : []),
      ],
      obj,
    })
  }

  /**
   * To obj for SDK generation.
   * @param parameters - Parameter declarations or parsed values used to construct the operation.
   * @returns The `Record<string, unknown>` result.
   */
  const toObj = (parameters: OperationParameter[]) =>
    parameters.reduce(
      (prev, curr) => {
        const key = curr.prop
        const value = config.useOptions
          ? dataPropertyAccess('data', curr)
          : parameterIdentifier(curr)
        if (key === value) {
          prev[key] = key
        } else if (escapeName(key) === key) {
          prev[key] = value
        } else {
          prev[`'${key}'`] = value
        }
        return prev
      },
      {} as Record<string, unknown>,
    )

  const obj: Record<string, any> = {
    method: operation.method,
    url: pathTemplateLiteral({
      parameters: operation.parametersPath,
      path: operation.path,
      /**
       * Value for parameter for SDK generation.
       * @param parameter - OpenAPI parameter declaration or parsed parameter model selected for this operation.
       * @returns The `string` result.
       */
      valueForParameter: (parameter) =>
        encodePathValue(
          config.useOptions
            ? dataPropertyAccess('data', parameter)
            : parameterIdentifier(parameter),
          config,
        ),
    }),
  }

  if (operation.parametersCookie.length) {
    obj.cookies = toObj(operation.parametersCookie)
  }

  if (operation.parametersHeader.length) {
    obj.headers = toObj(operation.parametersHeader)
  }

  if (operation.parametersQuery.length) {
    obj.query = toObj(operation.parametersQuery)
  }

  if (operation.parametersForm.length) {
    obj.formData = toObj(operation.parametersForm)
  }

  if (operation.parametersBody) {
    if (operation.parametersBody.in === 'formData') {
      if (config.useOptions) {
        obj.formData = dataPropertyAccess('data', operation.parametersBody)
      } else {
        obj.formData = parameterIdentifier(operation.parametersBody)
      }
    }
    if (operation.parametersBody.in === 'body') {
      if (config.useOptions) {
        obj.body = dataPropertyAccess('data', operation.parametersBody)
      } else {
        obj.body = parameterIdentifier(operation.parametersBody)
      }
    }
  }

  if (operation.responseHeader) {
    obj.responseHeader = operation.responseHeader
  }

  if (responseTransformerName) {
    obj.responseTransformer = responseTransformerName
  }

  return compiler.types.object({
    identifiers: [
      'body',
      'cookies',
      'formData',
      'headers',
      'query',
      'responseTransformer',
      ...(operation.parametersPath.length ? ['url'] : []),
    ],
    obj,
    shorthand: true,
  })
}

/**
 * To operation name for SDK generation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param handleIllegal - Handle illegal supplied to this operation under its declared contract.
 * @returns The `string` result.
 */
const toOperationName = (
  config: Pick<SdkRenderOptions, 'services'>,
  operation: Operation,
  handleIllegal: boolean,
) => {
  if (config.services.methodNameBuilder) {
    return config.services.methodNameBuilder(operation)
  }

  if (handleIllegal && operation.name.match(reservedWordsRegExp)) {
    return `${operation.name}_`
  }

  return operation.name
}

/**
 * To operation statements for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param onImport - Callback invoked for each import encountered by the transformation.
 * @param onClientImport - Callback collecting references to generated client types.
 * @returns The `ReturnStatement[]` result.
 */
const toOperationStatements = (
  client: Client,
  config: Pick<SdkRenderOptions, 'client' | 'name' | 'useOptions'>,
  openApi: OpenApi | undefined,
  operation: Operation,
  onImport: OnImport,
  onClientImport?: OnImport,
) => {
  const options = toRequestOptions(
    client,
    config,
    operation,
    onImport,
    onClientImport,
  )

  if (isStandaloneClient(config)) {
    const errorType = setUniqueTypeName({
      client,
      meta: operationTypeMeta(operation),
      nameTransformer: operationErrorTypeName,
    }).name

    /**
     * Success responses for SDK generation.
     */
    const successResponses = operation.responses.filter((response) =>
      response.responseTypes.includes('success'),
    )
    const responseType = successResponses.length
      ? setUniqueTypeName({
          client,
          meta: operationTypeMeta(operation),
          nameTransformer: operationResponseTypeName,
        }).name
      : 'void'
    return [
      compiler.return.functionCall({
        args: [options],
        name: `(options?.client ?? client).${operation.method.toLocaleLowerCase()}`,
        types:
          errorType && responseType
            ? [responseType, errorType]
            : errorType
              ? ['unknown', errorType]
              : responseType
                ? [responseType]
                : [],
      }),
    ]
  }

  if (config.name) {
    return [
      compiler.return.functionCall({
        args: [options],
        name: 'this.httpRequest.request',
      }),
    ]
  }

  if (config.client.name === 'angular') {
    return [
      compiler.return.functionCall({
        args: ['OpenAPI', 'this.http', options],
        name: '__request',
      }),
    ]
  }

  return [
    compiler.return.functionCall({
      args: ['OpenAPI', options],
      name: '__request',
    }),
  ]
}

/**
 * Process service for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param service - Selected parsed service and its operation group.
 * @param onNode - Callback invoked for each selected compiler node.
 * @param onImport - Callback invoked for each import encountered by the transformation.
 * @param onClientImport - Callback collecting references to generated client types.
 * @returns Completion after the synchronous state change or validation.
 */
const processService = (
  client: Client,
  config: SdkRenderOptions,
  openApi: OpenApi | undefined,
  service: Service,
  onNode: OnNode,
  onImport: OnImport,
  onClientImport: OnImport,
) => {
  const isStandalone = isStandaloneClient(config)

  let filteredOperations = service.operations
  if (config.services.filter) {
    const regexp = new RegExp(config.services.filter)
    filteredOperations = service.operations.filter((operation) =>
      regexp.test(`${operation.method} ${operation.path}`),
    )
  }

  filteredOperations.forEach((operation) => {
    if (operation.parameters.length) {
      generateImport({
        client,
        meta: operationTypeMeta(operation),
        nameTransformer: operationDataTypeName,
        onImport,
      })
    }

    if (isStandalone) {
      generateImport({
        client,
        meta: operationTypeMeta(operation),
        nameTransformer: operationErrorTypeName,
        onImport,
      })
    }

    /**
     * Success responses for SDK generation.
     */
    const successResponses = operation.responses.filter((response) =>
      response.responseTypes.includes('success'),
    )
    if (successResponses.length) {
      generateImport({
        client,
        meta: operationTypeMeta(operation),
        nameTransformer: operationResponseTypeName,
        onImport,
      })
    }
  })

  if (!config.services.asClass && !config.name) {
    filteredOperations.forEach((operation) => {
      const expression = compiler.types.function({
        parameters: toOperationParamType(client, config, operation),
        returnType: isStandalone
          ? undefined
          : toOperationReturnType(client, config, operation),
        statements: toOperationStatements(
          client,
          config,
          openApi,
          operation,
          onImport,
          onClientImport,
        ),
      })
      const statement = compiler.export.const({
        comment: toOperationComment(config, operation, openApi),
        expression,
        name: toOperationName(config, operation, true),
      })
      onNode(statement)
    })
    return
  }

  /**
   * Members for SDK generation.
   */
  let members: ClassElement[] = filteredOperations.map((operation) => {
    const node = compiler.class.method({
      accessLevel: 'public',
      comment: toOperationComment(config, operation, openApi),
      isStatic: config.name === undefined && config.client.name !== 'angular',
      name: toOperationName(config, operation, false),
      parameters: toOperationParamType(client, config, operation),
      returnType: isStandalone
        ? undefined
        : toOperationReturnType(client, config, operation),
      statements: toOperationStatements(
        client,
        config,
        openApi,
        operation,
        onImport,
        onClientImport,
      ),
    })
    return node
  })

  if (!members.length) {
    return
  }

  // Push to front constructor if needed
  if (config.name) {
    members = [
      compiler.class.constructor({
        multiLine: false,
        parameters: [
          {
            accessLevel: 'public',
            isReadOnly: true,
            name: 'httpRequest',
            type: 'BaseHttpRequest',
          },
        ],
      }),
      ...members,
    ]
  } else if (config.client.name === 'angular') {
    members = [
      compiler.class.constructor({
        multiLine: false,
        parameters: [
          {
            accessLevel: 'public',
            isReadOnly: true,
            name: 'http',
            type: 'HttpClient',
          },
        ],
      }),
      ...members,
    ]
  }

  const statement = compiler.class.create({
    decorator:
      config.client.name === 'angular'
        ? { args: [{ providedIn: 'root' }], name: 'Injectable' }
        : undefined,
    members,
    name: transformServiceName(service.name, config),
  })
  onNode(statement)
}

/**
 * Build services while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
 */
export const generateServices = async ({
  client,
  config,
  files,
  openApi,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: SdkRenderOptions

  /**
   * Files retained by the SDK generation contract.
   */
  files: Record<string, TypeScriptFile>

  /**
   * Open api retained by the SDK generation contract.
   */
  openApi?: OpenApi | undefined
}): Promise<void> => {
  if (!files.services) {
    return
  }

  let imports: string[] = []
  let clientImports: string[] = []

  for (const service of client.services) {
    processService(
      client,
      config,
      openApi,
      service,
      (node) => {
        files.services?.add(node)
      },
      (imported) => {
        imports = [...imports, imported]
      },
      (imported) => {
        clientImports = [...clientImports, imported]
      },
    )
  }

  // Import required packages and core files.
  if (isStandaloneClient(config)) {
    files.services?.addImport({
      imports: [
        'client',
        {
          asType: true,
          name: 'Options',
        },
        ...clientImports.filter(unique),
      ],
      module: config.client.inline ? './client' : config.client.name,
    })
  } else {
    if (config.client.name === 'angular') {
      files.services?.addImport({
        imports: 'Injectable',
        module: '@angular/core',
      })

      if (!config.name) {
        files.services?.addImport({
          imports: 'HttpClient',
          module: '@angular/common/http',
        })
      }

      files.services?.addImport({
        imports: { asType: true, name: 'Observable' },
        module: 'rxjs',
      })
    } else {
      files.services?.addImport({
        imports: { asType: true, name: 'CancelablePromise' },
        module: './core/CancelablePromise',
      })
    }

    if (config.services.response === 'response') {
      files.services?.addImport({
        imports: { asType: true, name: 'ApiResult' },
        module: './core/ApiResult',
      })
    }

    if (config.name) {
      files.services?.addImport({
        imports: {
          asType: config.client.name !== 'angular',
          name: 'BaseHttpRequest',
        },
        module: './core/BaseHttpRequest',
      })
    } else {
      files.services?.addImport({
        imports: 'OpenAPI',
        module: './core/OpenAPI',
      })
      files.services?.addImport({
        imports: { alias: '__request', name: 'request' },
        module: './core/request',
      })
    }
  }

  // Import all models required by the services.
  if (files.types && !files.types.isEmpty()) {
    /**
     * Imported types for SDK generation.
     */
    const importedTypes = imports.filter(unique).map((name) => ({
      // this detection could be done safer, but it shouldn't cause any issues
      asType: !name.endsWith('Transformer'),
      name,
    }))
    if (importedTypes.length) {
      files.services?.addImport({
        imports: importedTypes,
        module: `./${files.types.getName(false)}`,
      })
    }
  }
}
