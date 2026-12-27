import type { OpenApiReference as OpenApiReferenceV2 } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiReference'
import type { OpenApiReference as OpenApiReferenceV3 } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiReference'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/common/interfaces/OpenApi'

/**
 * Escaped ref slash used by openapi parsing.
 */
const ESCAPED_REF_SLASH = /~1/g

/**
 * Escaped ref tilde used by openapi parsing.
 */
const ESCAPED_REF_TILDE = /~0/g

/**
 * Resolve an in-document JSON Pointer, decoding URI escapes and JSON Pointer tokens.
 * @typeParam T - Expected model shape at the referenced location; input documents are validated upstream.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param item - Inline model or reference into the supplied OpenAPI document.
 * @returns The referenced object, or the same inline item when no $ref exists.
 * @throws An Error when a pointer segment does not exist, or URIError for invalid URI escaping.
 */
export function getRef<T>(
  openApi: OpenApi,
  item: T & (OpenApiReferenceV2 | OpenApiReferenceV3),
): T {
  if (item.$ref) {
    // Fetch the paths to the definitions, this converts:
    // "#/components/schemas/Form" to ["components", "schemas", "Form"]
    const paths = item.$ref.replace(/^#/g, '').split('/').filter(Boolean)

    // Try to find the reference by walking down the path,
    // if we cannot find it, then we throw an error.
    let result = openApi
    paths.forEach((path) => {
      const decodedPath = decodeURIComponent(
        path.replace(ESCAPED_REF_SLASH, '/').replace(ESCAPED_REF_TILDE, '~'),
      )
      if (result.hasOwnProperty(decodedPath)) {
        // @ts-ignore
        result = result[decodedPath]
      } else {
        throw new Error(`Could not find reference: "${item.$ref}"`)
      }
    })
    return result as T
  }
  return item as T
}
