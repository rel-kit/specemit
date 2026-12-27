import type {
  TypesProps,
  GenerateTypesMode,
  MethodMap,
  PathMap,
  PathsMap,
} from './types.types'
export type { TypesProps } from './types.types'
import {
  type Comments,
  compiler,
  type Node,
  TypeScriptFile,
} from '../compiler/index'
import type { Model, Operation, OperationParameter } from '../../openapi/index'
import type { OperationResponse } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { Method } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { isStandaloneClient } from '@specemit/sdk-generator-shared/utils/core/config'
import { enumEntry, enumUnionType } from '../../utils/core/enum'
import { escapeComment } from '../../utils/core/escape'
import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'
import { sortByName, sorterByName } from '../../utils/core/sort'
import {
  setUniqueTypeName,
  type SetUniqueTypeNameResult,
  toType,
} from '../../utils/core/type'
import {
  operationDataTypeName,
  operationErrorTypeName,
  operationResponseTypeName,
  operationTypeMeta,
} from './services'

/**
 * Tree name used by SDK generation.
 */
const treeName = '$OpenApiTs'

/**
 * Operation input type name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const operationInputTypeName = (name: string): string =>
  `${name.charAt(0).toUpperCase()}${name.slice(1)}Input`

/**
 * Empty model used by SDK generation.
 */
export const emptyModel: Model = {
  $refs: [],
  base: '',
  description: null,
  enum: [],
  enums: [],
  export: 'interface',
  imports: [],
  in: '',
  isDefinition: false,
  isNullable: false,
  isReadOnly: false,
  isRequired: false,
  link: null,
  name: '',
  properties: [],
  template: null,
  type: '',
}

/**
 * Build enum while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const generateEnum = ({
  leadingComment,
  comments,
  meta,
  obj,
  onNode,
  ...setUniqueTypeNameArgs
}: Omit<Parameters<typeof compiler.types.enum>[0], 'name'> &
  Pick<Parameters<typeof setUniqueTypeName>[0], 'client' | 'nameTransformer'> &
  Pick<Model, 'meta'> &
  Pick<TypesProps, 'onNode'>) => {
  // generate types only for top-level models
  if (!meta) {
    return
  }

  const { created, name } = setUniqueTypeName({
    create: true,
    meta,
    ...setUniqueTypeNameArgs,
  })
  if (created) {
    const node = compiler.types.enum({
      comments,
      leadingComment,
      name,
      obj,
    })
    onNode(node)
  }
}

/**
 * Build type while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `SetUniqueTypeNameResult` result.
 */
export const generateType = ({
  comment,
  meta,
  onCreated,
  onNode,
  type,
  ...setUniqueTypeNameArgs
}: Omit<Parameters<typeof compiler.typedef.alias>[0], 'name'> &
  Pick<Parameters<typeof setUniqueTypeName>[0], 'client' | 'nameTransformer'> &
  Pick<Model, 'meta'> &
  Pick<TypesProps, 'onNode'> & {
    /**
     * On created retained by the SDK generation contract.
     */
    onCreated?: ((name: string) => void) | undefined
  }): SetUniqueTypeNameResult => {
  // generate types only for top-level models
  if (!meta) {
    return {
      created: false,
      name: '',
    }
  }

  const result = setUniqueTypeName({
    create: true,
    meta,
    ...setUniqueTypeNameArgs,
  })
  const { created, name } = result
  if (created) {
    const node = compiler.typedef.alias({ comment, name, type })
    onNode(node)

    onCreated?.(name)
  }
  return result
}

/**
 * Process composition for SDK generation.
 * @param props - Property definitions used to build this object or declaration.
 * @returns Completion after the synchronous state change or validation.
 */
const processComposition = (props: TypesProps) => {
  processType(props)
  props.model.enums.forEach((enumerator) =>
    processEnum({ ...props, model: enumerator }),
  )
}

/**
 * Process enum for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const processEnum = ({ client, config, model, onNode }: TypesProps) => {
  const properties: Record<string | number, unknown> = {}
  const comments: Record<string | number, Comments> = {}
  model.enum.forEach((enumerator) => {
    const { key, value } = enumEntry(enumerator)
    properties[key] = value
    const comment = enumerator.customDescription || enumerator.description
    if (comment) {
      comments[key] = [escapeComment(comment)]
    }
  })

  const comment = [
    model.description && escapeComment(model.description),
    model.deprecated && '@deprecated',
  ]

  if (config.types.enums === 'typescript') {
    generateEnum({
      client,
      comments,
      leadingComment: comment,
      meta: model.meta,
      obj: properties,
      onNode,
    })
    return
  }

  generateType({
    client,
    comment,
    meta: model.meta,
    /**
     * On created for SDK generation.
     * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
     * @returns Completion after the synchronous state change or validation.
     */
    onCreated: (name) => {
      // create a separate JavaScript object export
      if (config.types.enums === 'javascript') {
        const expression = compiler.types.object({
          comments,
          multiLine: true,
          obj: properties,
          unescape: true,
        })
        const node = compiler.export.const({
          comment,
          constAssertion: true,
          expression,
          name,
        })
        onNode(node)
      }
    },
    onNode,
    type: enumUnionType(model.enum),
  })
}

/**
 * Process type for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const processType = ({ client, config, model, onNode }: TypesProps) => {
  generateType({
    client,
    comment: [
      model.description && escapeComment(model.description),
      model.deprecated && '@deprecated',
    ],
    meta: model.meta,
    onNode,
    type: toType(model, { ...config, sdkClient: client }),
  })
}

/**
 * Process model for SDK generation.
 * @param props - Property definitions used to build this object or declaration.
 * @returns Completion after the synchronous state change or validation.
 */
const processModel = (props: TypesProps) => {
  switch (props.model.export) {
    case 'all-of':
    case 'any-of':
    case 'one-of':
    case 'interface':
      return processComposition(props)
    case 'enum':
      return processEnum(props)
    default:
      return processType(props)
  }
}

/**
 * Build model type nodes while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Node[]` result.
 */
export const generateModelTypeNodes = ({
  client,
  config,
  names,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: Pick<SdkRenderOptions, 'client' | 'debug' | 'types'>

  /**
   * Names retained by the SDK generation contract.
   */
  names: ReadonlySet<string>
}): Node[] => {
  const nodes: Node[] = []
  for (const model of client.models) {
    if (names.has(model.name) || (model.meta && names.has(model.meta.name)))
      processModel({
        client,
        config,
        model,
        /**
         * On node for SDK generation.
         * @param node - Compiler or model node examined at the current traversal position.
         * @returns The `number` result.
         */
        onNode: (node) => nodes.push(node),
      })
  }
  return nodes
}

/**
 * Build type script file content while retaining the SDK generation conventions.
 * @param nodes - Nodes selected for ordered transformation or emission.
 * @returns The `string` result.
 */
export const createTypeScriptFileContent = (nodes: Node[]): string =>
  [
    '// This file is auto-generated by @specemit/sdk-generator',
    ...nodes.map((node) => compiler.utils.toString({ node, unescape: true })),
  ].join('\n\n')

/**
 * Collect model refs for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param refs - Referenced model identities retained during traversal.
 * @param imports - Import declarations collected for the emitted module.
 * @param seen - Invocation-local visited identities used to avoid repeated traversal.
 * @returns Completion after the synchronous state change or validation.
 */
const collectModelRefs = (
  model: Model | undefined,
  refs: Set<string>,
  imports: Set<string>,
  seen: Set<Model>,
) => {
  if (!model || seen.has(model)) {
    return
  }
  seen.add(model)

  model.$refs.forEach((ref) => refs.add(ref))
  model.imports.forEach((name) => imports.add(name))
  model.properties.forEach((property) =>
    collectModelRefs(property, refs, imports, seen),
  )
  model.enums.forEach((enumerator) =>
    collectModelRefs(enumerator, refs, imports, seen),
  )

  if (Array.isArray(model.link)) {
    model.link.forEach((item) => collectModelRefs(item, refs, imports, seen))
    return
  }

  collectModelRefs(model.link ?? undefined, refs, imports, seen)
}

/**
 * To shared import name for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns The `string` result.
 */
const toSharedImportName = (client: Client, name: string): string => {
  /**
   * Model for SDK generation.
   */
  const model = client.models.find(
    (model) => model.name === name || model.meta?.name === name,
  )
  if (model?.meta) {
    return (
      setUniqueTypeName({
        client,
        meta: model.meta,
      }).name || name
    )
  }

  if (
    name === 'file' &&
    client.models.some((model) => model.name === 'binary')
  ) {
    return 'binary'
  }

  return name.replace(reservedWordsRegExp, '_$1')
}

/**
 * Collect shared type imports for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param models - Generator models processed with their existing naming and reference metadata.
 * @returns The `string[]` result.
 */
export const collectSharedTypeImports = (
  client: Client,
  models: readonly Model[],
): string[] => {
  const refs = new Set<string>()
  const imports = new Set<string>()
  const seen = new Set<Model>()
  const importedModels = new Set<Model>()

  models.forEach((model) => collectModelRefs(model, refs, imports, seen))

  for (const ref of refs) {
    /**
     * Model for SDK generation.
     */
    const model = client.models.find((model) => model.meta?.$ref === ref)
    if (!model || importedModels.has(model)) {
      continue
    }
    importedModels.add(model)
    collectModelRefs(model, refs, imports, seen)
  }

  /**
   * Imported model names for SDK generation.
   */
  const importedModelNames = [...importedModels]
    .map(
      (model) =>
        setUniqueTypeName({
          client,
          meta: model.meta!,
        }).name,
    )
    .filter((name): name is string => Boolean(name))

  return [
    ...importedModelNames,
    ...[...imports].map((name) => toSharedImportName(client, name)),
  ]
    .filter((name, index, names) => names.indexOf(name) === index)
    .sort()
}

/**
 * Process service types for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const processServiceTypes = ({
  client,
  config,
  includeOperationTypes = true,
  includeTree = true,
  operationFilter,
  onNode,
}: Pick<TypesProps, 'client' | 'onNode'> & {
  /**
   * Config retained by the SDK generation contract.
   */
  config: Pick<SdkRenderOptions, 'client' | 'debug' | 'types'>

  /**
   * Include operation types retained by the SDK generation contract.
   */
  includeOperationTypes?: boolean

  /**
   * Include tree retained by the SDK generation contract.
   */
  includeTree?: boolean

  /**
   * Operation filter retained by the SDK generation contract.
   */
  operationFilter?: ((operation: Operation) => boolean) | undefined
}) => {
  const pathsMap: PathsMap = {}

  const isStandalone = isStandaloneClient(config)

  for (const service of client.services) {
    for (const operation of service.operations) {
      if (operationFilter && !operationFilter(operation)) {
        continue
      }

      if (!operation.parameters.length && !operation.responses.length) {
        continue
      }

      if (!pathsMap[operation.path]) {
        pathsMap[operation.path] = {}
      }
      const pathMap = pathsMap[operation.path]!

      if (!pathMap[operation.method]) {
        pathMap[operation.method] = {}
      }
      const methodMap = pathMap[operation.method]!
      methodMap.operation = operation

      if (operation.responses.length > 0) {
        if (!methodMap.res) {
          methodMap.res = {}
        }

        if (Array.isArray(methodMap.res)) {
          continue
        }

        operation.responses.forEach((response) => {
          methodMap.res![response.code] = response
        })
      }

      if (operation.parameters.length > 0) {
        /**
         * Body parameter for SDK generation.
         */
        let bodyParameter = operation.parameters.find(
          (parameter) => parameter.in === 'body',
        )
        if (!bodyParameter) {
          bodyParameter = operation.parameters.find(
            (parameter) => parameter.in === 'formData',
          )
        }
        const bodyParameters: OperationParameter = {
          mediaType: null,
          ...emptyModel,
          ...bodyParameter,
          in: 'body',
          isRequired: bodyParameter ? bodyParameter.isRequired : false,
          name: 'body',
          prop: 'body',
        }
        const headerParameters: OperationParameter = {
          ...emptyModel,
          in: 'header',
          isRequired: operation.parameters
            .filter((parameter) => parameter.in === 'header')
            .some((parameter) => parameter.isRequired),
          mediaType: null,
          name: isStandalone ? 'headers' : 'header',
          prop: isStandalone ? 'headers' : 'header',
          properties: operation.parameters
            .filter((parameter) => parameter.in === 'header')
            .sort(sorterByName),
        }
        const pathParameters: OperationParameter = {
          ...emptyModel,
          in: 'path',
          isRequired: operation.parameters
            .filter((parameter) => parameter.in === 'path')
            .some((parameter) => parameter.isRequired),
          mediaType: null,
          name: 'path',
          prop: 'path',
          properties: operation.parameters
            .filter((parameter) => parameter.in === 'path')
            .sort(sorterByName),
        }
        const queryParameters: OperationParameter = {
          ...emptyModel,
          in: 'query',
          isRequired: operation.parameters
            .filter((parameter) => parameter.in === 'query')
            .some((parameter) => parameter.isRequired),
          mediaType: null,
          name: 'query',
          prop: 'query',
          properties: operation.parameters
            .filter((parameter) => parameter.in === 'query')
            .sort(sorterByName),
        }
        const operationProperties = isStandalone
          ? [
              bodyParameters,
              headerParameters,
              pathParameters,
              queryParameters,
            ].filter(
              (param) =>
                param.properties.length ||
                param.$refs.length ||
                param.mediaType,
            )
          : sortByName([...operation.parameters])

        methodMap.req = operationProperties

        if (includeOperationTypes) {
          // create type export for operation data
          generateType({
            client,
            meta: operationTypeMeta(operation),
            nameTransformer: operationDataTypeName,
            onNode,
            type: toType(
              {
                ...emptyModel,
                isRequired: true,
                properties: operationProperties,
              },
              { ...config, sdkClient: client },
            ),
          })
        }
      }

      /**
       * Success responses for SDK generation.
       */
      const successResponses = operation.responses.filter((response) =>
        response.responseTypes.includes('success'),
      )

      if (includeOperationTypes && successResponses.length > 0) {
        // create type export for operation response
        generateType({
          client,
          meta: operationTypeMeta(operation),
          nameTransformer: operationResponseTypeName,
          onNode,
          type: toType(
            {
              ...emptyModel,
              export: 'any-of',
              isRequired: true,
              properties: successResponses,
            },
            { ...config, sdkClient: client },
          ),
        })

        /**
         * Error responses for SDK generation.
         */
        const errorResponses = operation.responses.filter((response) =>
          response.responseTypes.includes('error'),
        )

        if (errorResponses.length > 0 || isStandalone) {
          // create type export for operation error
          generateType({
            client,
            meta: operationTypeMeta(operation),
            nameTransformer: operationErrorTypeName,
            onNode,
            type: toType(
              errorResponses.length
                ? {
                    ...emptyModel,
                    export: 'all-of',
                    isRequired: true,
                    properties: errorResponses,
                  }
                : {
                    ...emptyModel,
                    base: 'unknown',
                    isRequired: true,
                    type: 'unknown',
                  },
              { ...config, sdkClient: client },
            ),
          })
        }
      }
    }
  }

  /**
   * Properties for SDK generation.
   */
  const properties = Object.entries(pathsMap).map(([path, pathMap]) => {
    const pathParameters = Object.entries(pathMap)
      .map(([_method, methodMap]) => {
        const method = _method as Method

        let methodParameters: Model[] = []

        if (methodMap.req && methodMap.operation) {
          const base = operationInputTypeName(methodMap.operation.name)
          const reqKey: Model = {
            ...emptyModel,
            base,
            export: 'reference',
            isRequired: true,
            name: 'req',
            properties: [],
            type: base,
          }
          methodParameters = [...methodParameters, reqKey]
        }

        if (methodMap.res) {
          const responseType = methodMap.operation
            ? operationResponseTypeName(methodMap.operation.name)
            : 'unknown'

          /**
           * Req res parameters for SDK generation.
           */
          const reqResParameters = Object.entries(methodMap.res).map(
            ([code, response]) => {
              const value: Model = {
                ...emptyModel,
                base: response.responseTypes.includes('success')
                  ? responseType
                  : 'unknown',
                export: 'reference',
                isRequired: true,
                name: String(code),
                type: response.responseTypes.includes('success')
                  ? responseType
                  : 'unknown',
              }
              return value
            },
          )

          const resKey: Model = {
            ...emptyModel,
            isRequired: true,
            name: 'res',
            properties: reqResParameters,
          }
          methodParameters = [...methodParameters, resKey]
        }

        const methodKey: Model = {
          ...emptyModel,
          isRequired: true,
          name: method.toLocaleLowerCase(),
          properties: methodParameters,
        }
        return methodKey
      })
      .filter(Boolean)
    const pathKey: Model = {
      ...emptyModel,
      isRequired: true,
      name: `'${path}'`,
      properties: pathParameters as Model[],
    }
    return pathKey
  })

  if (includeTree && config.types.tree) {
    generateType({
      client,
      meta: {
        $ref: '@specemit/sdk-generator',
        name: treeName,
      },
      onNode,
      type: toType(
        {
          ...emptyModel,
          properties,
        },
        { ...config, sdkClient: client },
      ),
    })
  }
}

/**
 * Build types while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns A Promise resolving to `Node[]`; rejections retain the boundary's error translation.
 */
export const generateTypes = async ({
  client,
  config,
  files,
  mode = 'all',
  operationFilter,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Config retained by the SDK generation contract.
   */
  config: Pick<SdkRenderOptions, 'client' | 'debug' | 'types'>

  /**
   * Files retained by the SDK generation contract.
   */
  files?: Record<string, TypeScriptFile>

  /**
   * Mode retained by the SDK generation contract.
   */
  mode?: GenerateTypesMode

  /**
   * Operation filter retained by the SDK generation contract.
   */
  operationFilter?: ((operation: Operation) => boolean) | undefined
}): Promise<Node[]> => {
  const nodes: Node[] = []

  /**
   * On node for SDK generation.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  const onNode: TypesProps['onNode'] = (node) => {
    nodes.push(node)
    files?.types?.add(node)
  }

  if (mode === 'all' || mode === 'shared') {
    for (const model of client.models) {
      processModel({ client, config, model, onNode })
    }
  }

  if (mode === 'all' || mode === 'operations' || mode === 'tree') {
    processServiceTypes({
      client,
      config,
      includeOperationTypes: mode !== 'tree',
      includeTree: mode !== 'operations',
      operationFilter,
      onNode,
    })
  }

  return nodes
}
