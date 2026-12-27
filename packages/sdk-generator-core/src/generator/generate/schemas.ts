import { compiler, TypeScriptFile } from '../compiler/index'
import type { OpenApi } from '../../openapi/index'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { ensureValidTypeScriptJavaScriptIdentifier } from '../../openapi/common/parser/sanitize'

/**
 * Ensure valid schema output for SDK generation.
 * @param schema - JSON Schema contract, retaining references and applicable validation keywords.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `object` result.
 */
const ensureValidSchemaOutput = (
  schema: unknown,
  config: Pick<SdkRenderOptions, 'schemas'>,
): object => {
  if (Array.isArray(schema)) {
    return schema.map((item) => ensureValidSchemaOutput(item, config))
  }

  if (typeof schema !== 'object' || schema === null) {
    return schema as object
  }

  const result = { ...schema }
  Object.entries(result).forEach(([key, value]) => {
    if (config.schemas.type === 'form') {
      if (
        [
          'description',
          'x-enum-descriptions',
          'x-enum-varnames',
          'x-enumNames',
          'title',
        ].includes(key)
      ) {
        // @ts-ignore
        delete result[key]
        return
      }
    }

    // refs are encoded probably by json-schema-ref-parser, didn't investigate
    // further
    if (key === '$ref' && typeof value === 'string') {
      // @ts-ignore
      result[key] = decodeURIComponent(value)
    }

    if (value && typeof value === 'object') {
      // @ts-ignore
      result[key] = ensureValidSchemaOutput(value, config)
    }
  })
  return result
}

/**
 * Build schemas while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
 */
export const generateSchemas = async ({
  config,
  file,
  openApi,
}: {
  /**
   * Config retained by the SDK generation contract.
   */
  config: Pick<SdkRenderOptions, 'schemas'>

  /**
   * File retained by the SDK generation contract.
   */
  file?: TypeScriptFile | undefined

  /**
   * Open api retained by the SDK generation contract.
   */
  openApi: OpenApi
}): Promise<void> => {
  if (!file) {
    return
  }

  /**
   * Add schema for SDK generation.
   * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
   * @param schema - JSON Schema contract, retaining references and applicable validation keywords.
   * @returns Completion after the synchronous state change or validation.
   */
  const addSchema = (name: string, schema: object) => {
    const validName = `$${ensureValidTypeScriptJavaScriptIdentifier(name)}`
    const obj = ensureValidSchemaOutput(schema, config)
    const expression = compiler.types.object({ obj })
    const statement = compiler.export.const({
      constAssertion: true,
      expression,
      name: validName,
    })
    file.add(statement)
  }

  // OpenAPI 2.0
  if ('swagger' in openApi) {
    Object.entries(openApi.definitions ?? {}).forEach(([name, definition]) => {
      addSchema(name, definition)
    })
  }

  // OpenAPI 3.x
  if ('openapi' in openApi) {
    Object.entries(openApi.components?.schemas ?? {}).forEach(
      ([name, schema]) => {
        addSchema(name, schema)
      },
    )
  }
}
