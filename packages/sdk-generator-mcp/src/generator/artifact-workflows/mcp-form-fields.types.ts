/**
 * Types of the form-field serializers in `mcp-form-fields.ts` and of the
 * body encodings `mcp-body-encoding.ts` reads from a contract.
 */

/**
 * One member of a tool's body argument. A tool call delivers JSON, so a
 * member is a JSON value; `undefined` and `Date` are accepted as well because
 * the runtime can also be called in process.
 */
export type FormFieldValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Date
  | FormFieldValue[]
  | FormFields

/** The members of a form body, or of an object nested in one, by name. */
export interface FormFields {
  [name: string]: FormFieldValue
}

/** One `name=value` pair of a form-urlencoded body, before URL encoding. */
export type FormFieldPair = [name: string, value: string]

/** How the contract serializes one form field, with the OpenAPI defaults applied. */
export interface FormFieldEncoding {
  /** OpenAPI style: `form`, `deepObject`, `spaceDelimited` or `pipeDelimited`. */
  readonly style: string

  /** Whether array items and object members are sent as separate pairs. */
  readonly explode: boolean
}

/** Declared encodings of a form body, by field name. */
export type FormBodyEncoding = Readonly<Record<string, FormFieldEncoding>>
