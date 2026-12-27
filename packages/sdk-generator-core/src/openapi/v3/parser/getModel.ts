import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { enumMeta } from '../../../utils/core/enum'
import type { Dictionary } from '@specemit/sdk-generator-shared/openapi/common/interfaces/Dictionary'
import type {
  Model,
  ModelMeta,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getDefault } from '../../common/parser/getDefault'
import { getEnums } from '../../common/parser/getEnums'
import { getPattern } from '../../common/parser/getPattern'
import { getRef } from '../../common/parser/getRef'
import { getType } from '../../common/parser/type'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiMediaType } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiMediaType'
import type { OpenApiOperation } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiOperation'
import type { OpenApiRequestBody } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiRequestBody'
import type { OpenApiResponse } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiResponse'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'
import {
  hasSchema,
  hasSupportedMediaTypeWithSchema,
  isSupportedMediaType,
} from './getContent'
import {
  findModelComposition,
  getModelComposition,
} from './getModelComposition'
import {
  getAdditionalPropertiesModel,
  getModelProperties,
} from './getModelProperties'
import {
  getDefinitionTypes,
  inferType,
  isDefinitionNullable,
} from './inferType'

/**
 * Unsupported schema features used by openapi parsing.
 */
const UNSUPPORTED_SCHEMA_FEATURES = [
  'contains',
  'dependentRequired',
  'dependentSchemas',
  'if',
  'not',
  'patternProperties',
  'then',
  'unevaluatedItems',
  'unevaluatedProperties',
] as const

/**
 * Unsupported issue for openapi parsing.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `GenerationIssue` result.
 */
const unsupportedIssue = ({
  code,
  message,
  pointer,
  schemaName,
  operation,
}: {
  /**
   * Code retained by the openapi parsing contract.
   */
  code: string

  /**
   * Message retained by the openapi parsing contract.
   */
  message: string

  /**
   * Pointer retained by the openapi parsing contract.
   */
  pointer: string

  /**
   * Schema name retained by the openapi parsing contract.
   */
  schemaName?: string | undefined

  /**
   * Operation retained by the openapi parsing contract.
   */
  operation?: OpenApiOperation
}): GenerationIssue => ({
  blocking: true,
  code,
  message,
  severity: 'error',
  sourceLocation: {
    kind: schemaName ? 'schema' : operation ? 'operation' : 'openapi',
    operationId: operation?.operationId,
    pointer,
    schemaName,
  },
})

/**
 * Collect unsupported schema issues for openapi parsing.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const collectUnsupportedSchemaIssues = ({
  issues,
  pointer,
  schema,
  schemaName,
}: {
  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: GenerationIssue[]

  /**
   * Pointer retained by the openapi parsing contract.
   */
  pointer: string

  /**
   * Executable validation contract for schema at the openapi parsing boundary.
   */
  schema: OpenApiSchema | null

  /**
   * Schema name retained by the openapi parsing contract.
   */
  schemaName?: string | undefined
}): void => {
  if (!schema) {
    return
  }

  UNSUPPORTED_SCHEMA_FEATURES.forEach((feature) => {
    if (schema[feature as keyof OpenApiSchema] !== undefined) {
      issues.push(
        unsupportedIssue({
          code: 'unsupported-schema-feature',
          message: `Schema feature "${feature}" is not supported for SDK generation. Remove it or model the schema with supported OpenAPI schema keywords.`,
          pointer: `${pointer}/${feature}`,
          schemaName,
        }),
      )
    }
  })

  Object.entries(schema.properties ?? {}).forEach(([propertyName, property]) =>
    collectUnsupportedSchemaIssues({
      issues,
      pointer: `${pointer}/properties/${propertyName}`,
      schema: property,
      schemaName,
    }),
  )

  if (schema.items && !Array.isArray(schema.items)) {
    collectUnsupportedSchemaIssues({
      issues,
      pointer: `${pointer}/items`,
      schema: schema.items,
      schemaName,
    })
  }

  ;['allOf', 'anyOf', 'oneOf'].forEach((compositionKey) => {
    const composition = schema[compositionKey as keyof OpenApiSchema]
    if (Array.isArray(composition)) {
      composition.forEach((entry, index) =>
        collectUnsupportedSchemaIssues({
          issues,
          pointer: `${pointer}/${compositionKey}/${index}`,
          schema: entry,
          schemaName,
        }),
      )
    }
  })
}

/**
 * Collect unsupported media issues for openapi parsing.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const collectUnsupportedMediaIssues = ({
  content,
  issues,
  operation,
  pointer,
}: {
  /**
   * Content retained by the openapi parsing contract.
   */
  content: Dictionary<OpenApiMediaType> | undefined

  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: GenerationIssue[]

  /**
   * Operation retained by the openapi parsing contract.
   */
  operation: OpenApiOperation

  /**
   * Pointer retained by the openapi parsing contract.
   */
  pointer: string
}): void => {
  const entries = Object.entries(content ?? {})
  const hasSupportedAlternative = hasSupportedMediaTypeWithSchema(content)

  entries.forEach(([mediaType, value]) => {
    const supportedMediaType = isSupportedMediaType(mediaType)

    if (hasSchema(value) && !supportedMediaType && !hasSupportedAlternative) {
      issues.push(
        unsupportedIssue({
          code: 'unsupported-media-type',
          message: `Media type "${mediaType}" is not supported for operation "${operation.operationId ?? pointer}". Use a supported request or response media type before generating the SDK.`,
          operation,
          pointer: `${pointer}/content/${mediaType}`,
        }),
      )
    }

    if (value.schema && (!hasSupportedAlternative || supportedMediaType)) {
      collectUnsupportedSchemaIssues({
        issues,
        pointer: `${pointer}/content/${mediaType}/schema`,
        schema: value.schema,
      })
    }
  })
}

/**
 * Collect unsupported request body issues for openapi parsing.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const collectUnsupportedRequestBodyIssues = ({
  issues,
  openApi,
  operation,
  pointer,
  requestBody,
}: {
  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: GenerationIssue[]

  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Operation retained by the openapi parsing contract.
   */
  operation: OpenApiOperation

  /**
   * Pointer retained by the openapi parsing contract.
   */
  pointer: string

  /**
   * Request body retained by the openapi parsing contract.
   */
  requestBody: OpenApiOperation['requestBody']
}): void => {
  if (!requestBody) {
    return
  }

  const resolvedRequestBody = getRef<OpenApiRequestBody>(openApi, requestBody)

  collectUnsupportedMediaIssues({
    content: resolvedRequestBody.content,
    issues,
    operation,
    pointer,
  })
}

/**
 * Collect unsupported response issues for openapi parsing.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns Completion after the synchronous state change or validation.
 */
const collectUnsupportedResponseIssues = ({
  issues,
  openApi,
  operation,
  pointer,
  response,
}: {
  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  issues: GenerationIssue[]

  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Operation retained by the openapi parsing contract.
   */
  operation: OpenApiOperation

  /**
   * Pointer retained by the openapi parsing contract.
   */
  pointer: string

  /**
   * Response retained by the openapi parsing contract.
   */
  response: OpenApiResponse
}): void => {
  const resolvedResponse = getRef<OpenApiResponse>(openApi, response)

  collectUnsupportedMediaIssues({
    content: resolvedResponse.content,
    issues,
    operation,
    pointer,
  })

  if (resolvedResponse.links) {
    issues.push(
      unsupportedIssue({
        code: 'unsupported-operation-feature',
        message: `OpenAPI response links are not supported for SDK generation in operation "${operation.operationId ?? pointer}". Remove links or model them outside the generated SDK contract.`,
        operation,
        pointer: `${pointer}/links`,
      }),
    )
  }
}

/**
 * Resolve unsupported open api issues from the supplied openapi parsing inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `GenerationIssue[]` result.
 */
export const getUnsupportedOpenApiIssues = (
  openApi: OpenApi,
): GenerationIssue[] => {
  const issues: GenerationIssue[] = []

  Object.entries(openApi.components?.schemas ?? {}).forEach(
    ([schemaName, schema]) =>
      collectUnsupportedSchemaIssues({
        issues,
        pointer: `/components/schemas/${schemaName}`,
        schema,
        schemaName,
      }),
  )

  Object.entries(openApi.paths ?? {}).forEach(([pathName, pathItem]) => {
    Object.entries(pathItem).forEach(([method, operation]) => {
      if (
        ![
          'connect',
          'delete',
          'get',
          'head',
          'options',
          'patch',
          'post',
          'put',
          'trace',
        ].includes(method)
      ) {
        return
      }

      const op = operation as OpenApiOperation
      const operationPointer = `/paths/${pathName}/${method}`

      if (op.callbacks && Object.keys(op.callbacks).length > 0) {
        issues.push(
          unsupportedIssue({
            code: 'unsupported-operation-feature',
            message: `OpenAPI callbacks are not supported for SDK generation in operation "${op.operationId ?? `${method.toUpperCase()} ${pathName}`}". Remove callbacks or generate them separately before exporting this SDK.`,
            operation: op,
            pointer: `${operationPointer}/callbacks`,
          }),
        )
      }

      collectUnsupportedRequestBodyIssues({
        issues,
        openApi,
        operation: op,
        pointer: `${operationPointer}/requestBody`,
        requestBody: op.requestBody,
      })

      Object.entries(op.responses ?? {}).forEach(([statusCode, response]) => {
        collectUnsupportedResponseIssues({
          issues,
          openApi,
          operation: op,
          pointer: `${operationPointer}/responses/${statusCode}`,
          response,
        })
      })
    })
  })

  return issues
}

/**
 * Resolve model from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Model` result.
 */
export const getModel = ({
  definition,
  initialValues = {},
  isDefinition = false,
  meta,
  openApi,
  options,
  parentDefinition = null,
  types,
}: Pick<Client, 'types'> & {
  /**
   * Definition retained by the openapi parsing contract.
   */
  definition: OpenApiSchema

  /**
   * Pass through initial model values
   */
  initialValues?: Partial<Model>

  /**
   * Is definition retained by the openapi parsing contract.
   */
  isDefinition?: boolean

  /**
   * Meta retained by the openapi parsing contract.
   */
  meta?: ModelMeta

  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Options retained by the openapi parsing contract.
   */
  options: ParserOptions

  /**
   * Parent definition retained by the openapi parsing contract.
   */
  parentDefinition?: OpenApiSchema | null
}): Model => {
  const definitionTypes = getDefinitionTypes(definition)
  const inferredType = inferType(definition, definitionTypes)

  const model: Model = {
    $refs: [],
    base: 'unknown',
    deprecated: Boolean(definition.deprecated),
    description: definition.description || null,
    enum: [],
    enums: [],
    exclusiveMaximum: definition.exclusiveMaximum,
    exclusiveMinimum: definition.exclusiveMinimum,
    export: 'interface',
    format: definition.format,
    imports: [],
    in: '',
    isDefinition,
    isNullable: isDefinitionNullable(definition),
    isReadOnly: definition.readOnly === true,
    isRequired: false,
    link: null,
    maxItems: definition.maxItems,
    maxLength: definition.maxLength,
    maxProperties: definition.maxProperties,
    maximum: definition.maximum,
    meta,
    minItems: definition.minItems,
    minLength: definition.minLength,
    minProperties: definition.minProperties,
    minimum: definition.minimum,
    multipleOf: definition.multipleOf,
    name: meta?.name ?? '',
    pattern: getPattern(definition.pattern),
    properties: [],
    template: null,
    type: 'unknown',
    uniqueItems: definition.uniqueItems,
    ...initialValues,
  }

  if (definition.$ref) {
    const definitionRef = getType({ options, type: definition.$ref })
    model.$refs = [...model.$refs, decodeURIComponent(definition.$ref)]
    model.base = definitionRef.base
    model.export = 'reference'
    model.imports = [...model.imports, ...definitionRef.imports]
    model.template = definitionRef.template
    model.type = definitionRef.type
    model.default = getDefault(definition, model)
    return model
  }

  if (inferredType === 'enum') {
    const enums = getEnums(definition, definition.enum)
    if (enums.length) {
      model.base = 'string'
      model.enum = [...model.enum, ...enums]
      model.export = 'enum'
      model.type = 'string'
      model.default = getDefault(definition, model)
      if (!model.meta) {
        model.meta = enumMeta(model)
      }
      return model
    }
  }

  if (
    definitionTypes.includes('array') &&
    (definition.items || definition.prefixItems)
  ) {
    if (definition.prefixItems) {
      /**
       * Array items for openapi parsing.
       */
      const arrayItems = definition.prefixItems.map((item) =>
        getModel({
          definition: item,
          openApi,
          options,
          parentDefinition: definition,
          types,
        }),
      )

      model.export = 'array'
      model.$refs = [
        ...model.$refs,
        ...arrayItems.reduce(
          (acc, m) => [...acc, ...m.$refs],
          [] as Model['$refs'],
        ),
      ]
      model.imports = [
        ...model.imports,
        ...arrayItems.reduce(
          (acc, m) => [...acc, ...m.imports],
          [] as Model['imports'],
        ),
      ]
      model.link = arrayItems
      model.default = getDefault(definition, model)
      return model
    }

    if (!definition.items) {
      return model
    }

    if (definition.items.$ref) {
      const arrayItems = getType({ options, type: definition.items.$ref })
      model.$refs = [...model.$refs, decodeURIComponent(definition.items.$ref)]
      model.base = arrayItems.base
      model.export = 'array'
      model.imports = [...model.imports, ...arrayItems.imports]
      model.template = arrayItems.template
      model.type = arrayItems.type
      model.default = getDefault(definition, model)
      return model
    }

    if (definition.items.anyOf && parentDefinition && parentDefinition.type) {
      const foundComposition = findModelComposition(parentDefinition)
      if (
        foundComposition &&
        foundComposition.definitions.some(
          (definition) => !getDefinitionTypes(definition).includes('array'),
        )
      ) {
        return getModel({
          definition: definition.items,
          openApi,
          options,
          parentDefinition: definition,
          types,
        })
      }
    }

    /**
     * if items are a plain array, infer any-of composition
     * {@link} https://github.com/ferdikoomen/openapi-typescript-codegen/issues/2062
     */
    const arrayItemsDefinition: OpenApiSchema = Array.isArray(definition.items)
      ? {
          anyOf: definition.items,
        }
      : definition.items
    const arrayItems = getModel({
      definition: arrayItemsDefinition,
      openApi,
      options,
      parentDefinition: definition,
      types,
    })
    model.base = arrayItems.base
    model.export = 'array'
    model.$refs = [...model.$refs, ...arrayItems.$refs]
    model.imports = [...model.imports, ...arrayItems.imports]
    model.link = arrayItems
    model.template = arrayItems.template
    model.type = arrayItems.type
    model.default = getDefault(definition, model)
    return model
  }

  const foundComposition = findModelComposition(definition)
  if (foundComposition) {
    const composition = getModelComposition({
      ...foundComposition,
      definition,
      getModel,
      model,
      openApi,
      options,
      types,
    })
    return { ...model, ...composition }
  }

  if (definitionTypes.includes('object') || definition.properties) {
    if (definition.properties) {
      model.base = 'unknown'
      model.export = 'interface'
      model.type = 'unknown'
      model.default = getDefault(definition, model)

      const modelProperties = getModelProperties({
        definition,
        getModel,
        openApi,
        options,
        parent: model,
        types,
      })
      modelProperties.forEach((modelProperty) => {
        model.$refs = [...model.$refs, ...modelProperty.$refs]
        model.enums = [...model.enums, ...modelProperty.enums]
        model.imports = [...model.imports, ...modelProperty.imports]
        model.properties = [...model.properties, modelProperty]
        if (modelProperty.export === 'enum') {
          model.enums = [...model.enums, modelProperty]
        }
      })

      if (definition.additionalProperties) {
        const modelProperty = getAdditionalPropertiesModel({
          definition,
          getModel,
          model,
          openApi,
          options,
          types,
        })
        model.properties.push(modelProperty)
      }

      return model
    }

    return getAdditionalPropertiesModel({
      definition,
      getModel,
      model,
      openApi,
      options,
      types,
    })
  }

  if (definition.const !== undefined) {
    const definitionConst = definition.const
    const modelConst =
      typeof definitionConst === 'string'
        ? `"${definitionConst}"`
        : `${definitionConst}`
    model.base = modelConst
    model.export = 'const'
    model.type = modelConst
    return model
  }

  // If the schema has a type than it can be a basic or generic type.
  if (definitionTypes.length) {
    const definitionType = getType({
      format: definition.format,
      options,
      type: definition.type,
    })
    model.base = definitionType.base
    model.export = 'generic'
    model.$refs = [...model.$refs, ...definitionType.$refs]
    model.imports = [...model.imports, ...definitionType.imports]
    model.isNullable = definitionType.isNullable || model.isNullable
    model.template = definitionType.template
    model.type = definitionType.type
    model.default = getDefault(definition, model)
    return model
  }

  return model
}
