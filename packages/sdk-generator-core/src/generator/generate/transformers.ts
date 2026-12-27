import type { ModelProps } from './transformers.types'
import ts from 'typescript'

import { compiler } from '../compiler/index'
import type {
  ModelMeta,
  Operation,
  OperationResponse,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { setUniqueTypeName, unsetUniqueTypeName } from '../../utils/core/type'
import {
  modelResponseTransformerTypeName,
  operationResponseTransformerTypeName,
  operationResponseTypeName,
  operationTypeMeta,
} from './services'
import { generateType, type TypesProps } from './types'

/**
 * Data variable name used by SDK generation.
 */
const dataVariableName = 'data'

/**
 * Test void response under the SDK generation contract.
 * @param response - Upstream response or parsed response model consumed at this stage.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isVoidResponse = (response: OperationResponse) =>
  response.base === 'unknown' &&
  response.export === 'generic' &&
  response.type === 'unknown'

/**
 * Reserve local type name for SDK generation.
 * @param localTypeNames - Names declared in this generated module.
 * @param baseName - Unsuffixed public name used before collision allocation.
 * @returns The `string` result.
 */
const reserveLocalTypeName = (
  localTypeNames: Set<string>,
  baseName: string,
): string => {
  let count = 1
  let name = baseName

  while (localTypeNames.has(name)) {
    count += 1
    name = `${baseName}${count}`
  }

  localTypeNames.add(name)
  return name
}

/**
 * Reserve local unique type name for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
const reserveLocalUniqueTypeName = ({
  client,
  localTypeNames,
  meta,
  nameTransformer,
}: Pick<TypesProps, 'client'> & {
  /**
   * Local type names retained by the SDK generation contract.
   */
  localTypeNames: Set<string>

  /**
   * Meta retained by the SDK generation contract.
   */
  meta: ModelMeta

  /**
   * Name transformer for SDK generation.
   * @param value - Value examined or transformed by the declared operation.
   * @returns The `string` result.
   */
  nameTransformer: (value: string) => string
}): string => {
  let count = 1

  while (true) {
    const { name } = setUniqueTypeName({
      client,
      count,
      create: true,
      meta,
      nameTransformer,
    })

    if (!localTypeNames.has(name)) {
      localTypeNames.add(name)
      return name
    }

    unsetUniqueTypeName({ client, name })
    count += 1
  }
}

/**
 * Resolve ref models from the supplied SDK generation inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Model[]` result.
 */
const getRefModels = ({
  client,
  model,
}: Pick<TypesProps, 'client' | 'model'>) => {
  return model.$refs
    .map((ref) => client.models.find((model) => model.meta?.$ref === ref))
    .filter((model): model is NonNullable<typeof model> => Boolean(model))
}

/**
 * Ensure model response transformer exists for SDK generation.
 * @param props - Property definitions used to build this object or declaration.
 * @returns The `{ created: boolean; name: string; }` result.
 */
const ensureModelResponseTransformerExists = (
  props: Omit<ModelProps, 'path'>,
) => {
  const modelName =
    setUniqueTypeName({
      client: props.client,
      meta: props.model.meta!,
    }).name || props.model.meta!.name

  if (props.localTypeNames) {
    const name = reserveLocalTypeName(
      props.localTypeNames,
      modelResponseTransformerTypeName(modelName),
    )
    props.onNode(
      compiler.typedef.alias({
        name,
        type: `(${dataVariableName}: any) => ${modelName}`,
      }),
    )
    const statements = processModel({
      ...props,
      meta: {
        $ref: `transformers/${modelName}`,
        name,
      },
      path: [dataVariableName],
    })
    const transformer = generateResponseTransformer({
      ...props,
      async: false,
      name,
      statements,
    })

    if (!transformer.created) {
      props.localTypeNames.delete(name)
    }

    return transformer
  }

  const { name } = generateType({
    ...props,
    meta: {
      $ref: `transformers/${modelName}`,
      name: modelName,
    },
    nameTransformer: modelResponseTransformerTypeName,
    /**
     * On created for SDK generation.
     * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
     * @returns Completion after the synchronous state change or validation.
     */
    onCreated: (name) => {
      const statements = processModel({
        ...props,
        meta: {
          $ref: `transformers/${modelName}`,
          name,
        },
        path: [dataVariableName],
      })
      generateResponseTransformer({
        ...props,
        async: false,
        name,
        statements,
      })
    },
    type: `(${dataVariableName}: any) => ${modelName}`,
  })

  const result = {
    created: Boolean(props.client.types[name]),
    name,
  }
  return result
}

/**
 * Process array for SDK generation.
 * @param props - Property definitions used to build this object or declaration.
 * @returns The `ts.Statement[]` result.
 */
const processArray = (props: ModelProps) => {
  const { model } = props
  const refModels = getRefModels(props)

  if (refModels.length === 1) {
    const refModel = refModels[0]
    if (!refModel) {
      return []
    }
    const { created, name: nameModelResponseTransformer } =
      ensureModelResponseTransformerExists({ ...props, model: refModel })

    if (!created) {
      return []
    }

    return [
      compiler.transform.arrayTransformMutation({
        path: props.path,
        transformerName: nameModelResponseTransformer,
      }),
    ]
  }

  if (model.format === 'date' || model.format === 'date-time') {
    return [
      compiler.transform.mapArray({
        path: props.path,
        transformExpression: compiler.transform.newDate({
          parameterName: 'item',
        }),
      }),
    ]
  }

  // Not transform for this type
  return []
}

/**
 * Process property for SDK generation.
 * @param props - Property definitions used to build this object or declaration.
 * @returns The `ts.Statement[]` result.
 */
const processProperty = (props: ModelProps) => {
  const { model } = props
  const path = [...props.path, model.name]

  if (
    model.type === 'string' &&
    model.export !== 'array' &&
    (model.format === 'date-time' || model.format === 'date')
  ) {
    return [compiler.transform.dateTransformMutation({ path })]
  }

  // otherwise we recurse in case it's an object/array, and if it's not that will just bail with []
  return processModel({
    ...props,
    model,
    path,
  })
}

/**
 * Process model for SDK generation.
 * @param props - Property definitions used to build this object or declaration.
 * @returns The `ts.Statement[]` result.
 */
const processModel = (props: ModelProps): ts.Statement[] => {
  const { model } = props

  switch (model.export) {
    case 'array':
      return processArray(props)
    case 'interface':
      return model.properties.flatMap((property) =>
        processProperty({ ...props, model: property }),
      )
    case 'reference': {
      if (model.$refs.length !== 1) {
        return []
      }
      const refModels = getRefModels(props)
      const refModel = refModels[0]
      if (!refModel) {
        return []
      }

      const { created, name: nameModelResponseTransformer } =
        ensureModelResponseTransformerExists({ ...props, model: refModel })

      if (!created) {
        return []
      }

      return model.in === 'response'
        ? [
            compiler.convert.expressionToStatement({
              expression: compiler.function.call({
                functionName: nameModelResponseTransformer,
                parameters: [dataVariableName],
              }),
            }),
          ]
        : compiler.transform.transformItem({
            path: props.path,
            transformerName: nameModelResponseTransformer,
          })
    }
    // unsupported
    default:
      return []
  }
}

/**
 * Build response transformer while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `{ created: boolean; name: string; }` result.
 */
const generateResponseTransformer = ({
  async,
  client,
  name,
  onNode,
  onRemoveNode,
  statements,
}: Pick<TypesProps, 'client' | 'onNode' | 'onRemoveNode'> & {
  /**
   * Async retained by the SDK generation contract.
   */
  async: boolean

  /**
   * Name retained by the SDK generation contract.
   */
  name: string

  /**
   * Statements retained by the SDK generation contract.
   */
  statements: Array<ts.Statement>
}) => {
  const result = {
    created: false,
    name,
  }

  if (!statements.length) {
    // clean up created type for response transformer if it turns out
    // the transformer was never generated
    unsetUniqueTypeName({
      client,
      name,
    })
    onRemoveNode?.()
    return result
  }

  const expression = compiler.types.function({
    async,
    multiLine: true,
    parameters: [
      {
        name: dataVariableName,
      },
    ],
    statements: [
      ...statements,
      compiler.return.statement({
        expression: ts.factory.createIdentifier(dataVariableName),
      }),
    ],
  })
  const statement = compiler.export.const({
    expression,
    name,
    typeName: name,
  })
  onNode(statement)

  return {
    created: true,
    name,
  }
}

/**
 * Build response transformers while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
 */
export const generateResponseTransformers = async ({
  client,
  config,
  localTypeNames,
  onNode,
  onRemoveNode,
  operations,
}: Pick<TypesProps, 'client' | 'config' | 'onNode' | 'onRemoveNode'> & {
  /**
   * Local type names retained by the SDK generation contract.
   */
  localTypeNames?: Set<string> | undefined

  /**
   * Operations retained by the SDK generation contract.
   */
  operations?: readonly Operation[] | undefined
}) => {
  for (const operation of operations ??
    client.services.flatMap((service) => service.operations)) {
    /**
     * Success responses for SDK generation.
     */
    const successResponses = operation.responses.filter((response) =>
      response.responseTypes.includes('success'),
    )

    if (!successResponses.length) {
      continue
    }

    /**
     * Non void responses for SDK generation.
     */
    const nonVoidResponses = successResponses.filter(
      (response) => !isVoidResponse(response),
    )

    if (!nonVoidResponses.length) {
      continue
    }

    if (nonVoidResponses.length > 1) {
      continue
    }

    const responseTypeName =
      setUniqueTypeName({
        client,
        meta: operationTypeMeta(operation),
        nameTransformer: operationResponseTypeName,
      }).name || operationResponseTypeName(operation.name)

    if (localTypeNames) {
      const transformerMeta = {
        $ref: `transformers/${responseTypeName}`,
        name: responseTypeName,
      }
      const transformerName = reserveLocalUniqueTypeName({
        client,
        localTypeNames,
        meta: transformerMeta,
        nameTransformer: operationResponseTransformerTypeName,
      })
      onNode(
        compiler.typedef.alias({
          name: transformerName,
          type: `(${dataVariableName}: any) => Promise<${responseTypeName}>`,
        }),
      )
      const statements =
        successResponses.length > 1
          ? successResponses.flatMap((response) => {
              const statements = processModel({
                client,
                config,
                localTypeNames,
                meta: {
                  $ref: `transformers/${responseTypeName}`,
                  name: responseTypeName,
                },
                model: response,
                onNode,
                onRemoveNode,
                path: [dataVariableName],
              })

              if (!statements.length) {
                return []
              }

              return [
                compiler.logic.if({
                  expression: compiler.logic.safeAccess(['data']),
                  thenStatement: ts.factory.createBlock(statements),
                }),
              ]
            })
          : processModel({
              client,
              config,
              localTypeNames,
              meta: {
                $ref: `transformers/${responseTypeName}`,
                name: responseTypeName,
              },
              model: nonVoidResponses[0]!,
              onNode,
              onRemoveNode,
              path: [dataVariableName],
            })
      const transformer = generateResponseTransformer({
        async: true,
        client,
        name: transformerName,
        onNode,
        onRemoveNode,
        statements,
      })

      if (!transformer.created) {
        localTypeNames.delete(transformerName)
      }

      continue
    }

    const name = responseTypeName
    generateType({
      client,
      meta: {
        $ref: `transformers/${name}`,
        name,
      },
      nameTransformer: operationResponseTransformerTypeName,
      /**
       * On created for SDK generation.
       * @param nameCreated - Generated name after normalization and allocation.
       * @returns Completion after the synchronous state change or validation.
       */
      onCreated: (nameCreated) => {
        const statements =
          successResponses.length > 1
            ? successResponses.flatMap((response) => {
                const statements = processModel({
                  client,
                  config,
                  localTypeNames,
                  meta: {
                    $ref: `transformers/${name}`,
                    name,
                  },
                  model: response,
                  onNode,
                  onRemoveNode,
                  path: [dataVariableName],
                })

                // assume unprocessed responses are void
                if (!statements.length) {
                  return []
                }

                return [
                  compiler.logic.if({
                    expression: compiler.logic.safeAccess(['data']),
                    thenStatement: ts.factory.createBlock(statements),
                  }),
                ]
              })
            : processModel({
                client,
                config,
                localTypeNames,
                meta: {
                  $ref: `transformers/${name}`,
                  name,
                },
                model: nonVoidResponses[0]!,
                onNode,
                onRemoveNode,
                path: [dataVariableName],
              })
        generateResponseTransformer({
          async: true,
          client,
          name: nameCreated,
          onNode,
          onRemoveNode,
          statements,
        })
      },
      onNode,
      type: `(${dataVariableName}: any) => Promise<${name}>`,
    })
  }
}
