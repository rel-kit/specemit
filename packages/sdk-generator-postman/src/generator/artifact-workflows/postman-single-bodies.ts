/**
 * Body handling for a collection request that stands alone, the counterpart
 * of what `postman-merged-requests.ts` does for requests folded into one
 * operation.
 *
 * `markJsonRawBody` runs on the prepared collection before conversion. A raw
 * body that parses as a JSON object or array, with no `Content-Type` header
 * and no raw language other than `text`, is marked as JSON; the converter
 * otherwise files it under `text/plain` with a `string` schema.
 * `inferRequestBodySchema` runs on each converted operation. The converter
 * gives a JSON request body the bare schema `{ type: object }`; the schema is
 * replaced with one inferred from the body's examples by the same rules that
 * describe merged bodies, so no property is `required` on the evidence of a
 * single request. Saved response bodies are handled by
 * `postman-saved-responses.ts`.
 *
 * Both functions are pure apart from the stated mutation of their argument.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { mergeBodySchemas } from './postman-body-schema'
/**
 * Tell whether a media type name is JSON.
 * @param name - Media type as the OpenAPI document writes it.
 * @returns True for `application/json` and every `+json` type.
 */
const isJsonMedia = (name: string): boolean =>
  name === 'application/json' || name.endsWith('+json')

/**
 * Tell whether text is a JSON object or array.
 * @param text - Raw body text.
 * @returns True when it parses and its top level is an object or an array.
 */
const isJsonContainer = (text: string): boolean => {
  try {
    const parsed: JsonObject[string] = JSON.parse(text)
    return Array.isArray(parsed) || isRecord(parsed)
  } catch {
    // Text that does not parse is not a JSON body; it stays as written.
    return false
  }
}

/**
 * Mark an unlabelled raw JSON body as JSON.
 * @param request - Request Object of the prepared collection; its body options are mutated when the body qualifies.
 * @returns True when the body was marked.
 */
export const markJsonRawBody = (request: JsonObject): boolean => {
  const body = record(request.body)
  if (body.mode !== 'raw' || typeof body.raw !== 'string') return false
  const headers = Array.isArray(request.header) ? request.header : []
  const declared = headers.some(
    (header) =>
      isRecord(header) && String(header.key).toLowerCase() === 'content-type',
  )
  const language = record(record(body.options).raw).language
  const unlabelled = language === undefined || language === 'text'
  if (declared || !unlabelled || !isJsonContainer(body.raw)) return false
  body.options = {
    ...record(body.options),
    raw: { ...record(record(body.options).raw), language: 'json' },
  }
  return true
}

/**
 * Replace the bare schema of a JSON request body with one inferred from its examples.
 * @param operation - Operation Object from the converter; mutated.
 * @returns Nothing; a body without a decoded JSON example, or with a schema that already names properties, is left alone.
 */
export const inferRequestBodySchema = (operation: JsonObject): void => {
  const content = record(record(operation.requestBody).content)
  for (const [mediaType, media] of Object.entries(content)) {
    if (!isJsonMedia(mediaType) || !isRecord(media)) continue
    const schema = record(media.schema)
    const bare =
      schema.properties === undefined &&
      schema.items === undefined &&
      Object.keys(schema).every((key) => key === 'type')
    const values = [
      ...Object.values(record(media.examples)).map(
        (item) => record(item).value,
      ),
      media.example,
    ].filter((value) => Array.isArray(value) || isRecord(value))
    if (bare && values.length > 0) media.schema = mergeBodySchemas(values)
  }
}
