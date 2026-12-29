/**
 * Reads the `encoding` object of a request body for MCP generation
 * (`mcp.ts`). A form-urlencoded body keeps the `style` and `explode` its
 * fields declare, with the OpenAPI defaults applied the way the SDK
 * generator's `formBodyEncodings` applies them, so the served runtime
 * (`mcp-form-fields.ts`) serializes a tool call exactly like the SDK method.
 * An `encoding` on any other media type is not honored by the runtime, and
 * the caller skips such an operation instead of sending a body the API may
 * read differently. Pure and synchronous.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { FormBodyEncoding } from './mcp-form-fields.types'

/** The media type whose field encodings the runtime follows. */
const formMediaType = 'application/x-www-form-urlencoded'

/**
 * Read the field encodings of a request body.
 * @param mediaType - Selected media type, without parameters.
 * @param declared - The media type object's `encoding`, already narrowed to an object; empty when the contract has none.
 * @returns One entry per form-urlencoded field that declares `style` or `explode` (`form` and its explode default fill the gaps); an empty object when nothing is declared; `undefined` when another media type declares an encoding, which the runtime cannot honor.
 */
export const declaredBodyEncoding = (
  mediaType: string,
  declared: JsonObject,
): FormBodyEncoding | undefined => {
  const fields = Object.entries(declared)
  if (fields.length === 0) return {}
  if (mediaType !== formMediaType) return undefined
  return Object.fromEntries(
    fields.flatMap(([field, value]) => {
      const source = typeof value === 'object' && value !== null ? value : {}
      const style = 'style' in source ? source.style : undefined
      const explode = 'explode' in source ? source.explode : undefined
      if (style === undefined && explode === undefined) return []
      const fieldStyle = typeof style === 'string' ? style : 'form'
      const isExploded =
        typeof explode === 'boolean' ? explode : fieldStyle === 'form'
      return [[field, { style: fieldStyle, explode: isExploded }] as const]
    }),
  )
}
