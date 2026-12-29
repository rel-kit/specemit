import type {
  TypeRenderOptions,
  SetUniqueTypeNameResult,
  UnsetUniqueTypeNameResult,
} from './type.types'
export type {
  SetUniqueTypeNameResult,
  UnsetUniqueTypeNameResult,
} from './type.types'
import {
  compiler,
  type Property,
  type TypeNode,
} from '../../generator/compiler/index'
import type { Model } from '../../openapi/index'
import type { ModelMeta } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { transformTypeKeyName } from '../../openapi/common/parser/type'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { isStandaloneClient } from '@specemit/sdk-generator-shared/utils/core/config'
import { refSchemasPartial } from './const'
import { enumValue } from './enum'
import { escapeComment, escapeName, unescapeName } from './escape'
import { getSchemasMeta } from './meta'
import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'
import { unique } from './unique'

/**
 * Builtin type names used by SDK generation.
 */
const builtinTypeNames = new Set([
  'any',
  'Blob',
  'boolean',
  'Date',
  'File',
  'never',
  'null',
  'number',
  'object',
  'string',
  'unknown',
  'void',
])

/**
 * Base for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `TypeNode` result.
 */
const base = (model: Model, options: TypeRenderOptions) => {
  if (model.base === 'binary') {
    return compiler.typedef.union(['Blob', 'File'])
  }

  if (model.base === 'file' && options.sdkClient?.types.binary) {
    return compiler.typedef.basic('binary')
  }

  if (
    options.types.dates &&
    (model.format === 'date-time' || model.format === 'date')
  ) {
    return compiler.typedef.basic('Date')
  }

  const componentTypeName =
    model.base && !builtinTypeNames.has(model.base)
      ? Object.entries(options.sdkClient?.types ?? {}).find(
          ([, meta]) =>
            meta.name === model.base && meta.$ref.startsWith(refSchemasPartial),
        )?.[0]
      : undefined

  return compiler.typedef.basic(
    componentTypeName ??
      (builtinTypeNames.has(model.base)
        ? model.base
        : model.base.replace(reservedWordsRegExp, '_$1')),
  )
}

/**
 * Shared type name for meta for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param meta - Documentation navigation or artifact metadata for this entry.
 * @param fallback - Default used when the primary value is unavailable.
 * @returns The `string` result.
 */
const sharedTypeNameForMeta = (
  client: Client | undefined,
  meta: ModelMeta,
  fallback: string,
): string =>
  client
    ? setUniqueTypeName({
        client,
        meta,
      }).name ||
      Object.entries(client.types).find(
        ([, value]) => value.$ref === meta.$ref,
      )?.[0] ||
      fallback.replace(reservedWordsRegExp, '_$1')
    : fallback.replace(reservedWordsRegExp, '_$1')

/**
 * Type reference for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `UnionTypeNode` result.
 */
const typeReference = (model: Model, options: TypeRenderOptions) => {
  // nullable is false when base is null to avoid duplicate null statements
  const isNullable = model.base === 'null' ? false : model.isNullable
  let typeNode = base(model, options)
  /**
   * special handling for single reference. The current approach didn't handle
   * transformed names, this fixes that. We should add a more robust solution,
   * but this will work for now.
   * See parser regressions for enum and alias import deduplication.
   */
  if (model.export === 'reference' && model.$refs.length === 1) {
    const ref = model.$refs[0]
    if (ref?.startsWith(refSchemasPartial)) {
      const meta = {
        ...getSchemasMeta(model.base, options),
        $ref: ref,
      }
      typeNode = compiler.typedef.basic(
        sharedTypeNameForMeta(options.sdkClient, meta, meta.name),
      )
    }
  }
  const unionNode = compiler.typedef.union([typeNode], isNullable)
  return unionNode
}

/**
 * Type array for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `TypeNode` result.
 */
const typeArray = (model: Model, options: TypeRenderOptions) => {
  if (model.link) {
    // We treat an array of `model.link` as constant size array definition.
    if (Array.isArray(model.link)) {
      /**
       * Types for SDK generation.
       */
      const types = model.link.map((m) => toType(m, options))
      const tuple = compiler.typedef.tuple({
        isNullable: model.isNullable,
        types,
      })
      return tuple
    }

    // Special case where we use tuple to define constant size array.
    if (
      model.export === 'array' &&
      model.maxItems &&
      model.minItems &&
      model.maxItems === model.minItems &&
      model.maxItems <= 100
    ) {
      const types = Array(model.maxItems).fill(toType(model.link, options))
      const tuple = compiler.typedef.tuple({
        isNullable: model.isNullable,
        types,
      })
      return tuple
    }

    return compiler.typedef.array(
      [toType(model.link, options)],
      model.isNullable,
    )
  }

  return compiler.typedef.array([base(model, options)], model.isNullable)
}

/**
 * Type enum for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `UnionTypeNode` result.
 */
const typeEnum = (model: Model) => {
  /**
   * Values for SDK generation.
   */
  const values = model.enum.map((enumerator) => enumValue(enumerator.value))
  return compiler.typedef.union(values, model.isNullable)
}

/**
 * Type dict for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `TypeNode` result.
 */
const typeDict = (model: Model, options: TypeRenderOptions) => {
  const type =
    model.link && !Array.isArray(model.link)
      ? toType(model.link, options)
      : base(model, options)
  return compiler.typedef.record(['string'], [type], model.isNullable)
}

/**
 * Type union for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `UnionTypeNode` result.
 */
const typeUnion = (model: Model, options: TypeRenderOptions) => {
  const models = model.properties
  const types = models
    .map((model) =>
      compiler.utils.toString({ node: toType(model, options), unescape: true }),
    )
    .filter(unique)
  return compiler.typedef.union(types, model.isNullable)
}

/**
 * Type intersect for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `TypeNode` result.
 */
const typeIntersect = (model: Model, options: TypeRenderOptions) => {
  const types = model.properties
    .map((m) =>
      compiler.utils.toString({ node: toType(m, options), unescape: true }),
    )
    .filter(unique)
  return compiler.typedef.intersect(types, model.isNullable)
}

/**
 * Type interface for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `TypeNode` result.
 */
const typeInterface = (model: Model, options: TypeRenderOptions) => {
  if (!model.properties.length) {
    return compiler.typedef.basic('unknown')
  }

  const isStandalone = isStandaloneClient(options.client)

  /**
   * Properties for SDK generation.
   */
  const properties: Property[] = model.properties.map((property) => {
    let maybeRequired = property.isRequired ? '' : '?'
    let value = toType(property, options)
    // special case for additional properties type
    if (property.name === '[key: string]' && model.properties.length > 1) {
      // Every declared property must be assignable to the index value, and an
      // array or nullable one is not assignable to the declared value type.
      maybeRequired = ''
      value = compiler.typedef.basic('unknown')
    } else if (property.name === '[key: string]' && maybeRequired) {
      maybeRequired = ''
      value = compiler.typedef.union([value, 'undefined'])
    }
    return {
      comment: [
        property.description && escapeComment(property.description),
        property.deprecated && '@deprecated',
      ],
      isReadOnly: property.isReadOnly,
      isRequired: maybeRequired === '',
      name: escapeName(
        unescapeName(
          isStandalone
            ? transformTypeKeyName(property.name, options)
            : property.name,
        ),
      ),
      type: value,
    }
  })

  return compiler.typedef.interface(properties, model.isNullable)
}

/**
 * To type for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `TypeNode` result.
 */
export const toType = (model: Model, options: TypeRenderOptions): TypeNode => {
  switch (model.export) {
    case 'all-of':
      return typeIntersect(model, options)
    case 'any-of':
    case 'one-of':
      return typeUnion(model, options)
    case 'array':
      return typeArray(model, options)
    case 'dictionary':
      return typeDict(model, options)
    case 'enum':
      return typeEnum(model)
    case 'interface':
      return typeInterface(model, options)
    case 'const':
    case 'generic':
    case 'reference':
    default:
      return typeReference(model, options)
  }
}

/**
 * Generates a unique name for the exported type for given model meta.
 * @param args.client Internal client instance
 * @param args.count Unique key for deduplication
 * @param args.create If a name record does not exist, should it be created?
 * @param args.meta Meta property from the model
 * @param args.nameTransformer Function for transforming name into the final
 * value. In different contexts, a different strategy might be used. For
 * example, slashes `/` are invalid in TypeScript identifiers, but okay in
 * a JavaScript object key name.
 * @returns {SetUniqueTypeNameResult}
 * @param options - Options controlling this operation under the owning domain contract.
 */
export const setUniqueTypeName = ({
  client,
  count = 1,
  create = false,
  meta,
  nameTransformer,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Count retained by the SDK generation contract.
   */
  count?: number

  /**
   * Create retained by the SDK generation contract.
   */
  create?: boolean

  /**
   * Meta retained by the SDK generation contract.
   */
  meta: ModelMeta

  /**
   * Name transformer retained by the SDK generation contract.
   */
  nameTransformer?: ((value: string) => string) | undefined
}): SetUniqueTypeNameResult => {
  let result: SetUniqueTypeNameResult = {
    created: false,
    name: '',
  }
  let name = meta.name
  if (nameTransformer) {
    name = nameTransformer(name)
  }
  if (count > 1) {
    name = `${name}${count}`
  }
  const type = client.types[name]
  if (!type) {
    /**
     * Model for SDK generation.
     */
    const model = client.models.find(
      (candidate) => candidate.meta?.name === name,
    )
    if (model?.meta && model.meta.$ref !== meta.$ref) {
      return setUniqueTypeName({
        client,
        count: count + 1,
        create,
        meta,
        nameTransformer,
      })
    }
    if (create) {
      client.types[name] = meta
      result = {
        created: true,
        name,
      }
    } else if (count > 1) {
      result = {
        created: false,
        name,
      }
    }
  } else if (type.$ref === meta.$ref) {
    result = {
      created: false,
      name,
    }
  } else {
    result = setUniqueTypeName({
      client,
      count: count + 1,
      create,
      meta,
      nameTransformer,
    })
  }
  return result
}

/**
 * Unset unique type name for SDK generation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `UnsetUniqueTypeNameResult` result.
 */
export const unsetUniqueTypeName = ({
  client,
  name,
}: {
  /**
   * Client retained by the SDK generation contract.
   */
  client: Client

  /**
   * Name retained by the SDK generation contract.
   */
  name: string
}): UnsetUniqueTypeNameResult => {
  let result: UnsetUniqueTypeNameResult = {
    deleted: false,
    name: '',
  }
  if (!client.types[name]) {
    return result
  }
  delete client.types[name]
  result = {
    deleted: true,
    name,
  }
  return result
}
