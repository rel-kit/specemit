/**
 * Types for `operationContract.ts` and the modules built on it
 * (`parameterEncodings.ts`, `requestTransport.ts`, `multipartBinary.ts`). They describe the source
 * contract as plain JSON, which is what the generator holds after parsing a
 * JSON or YAML document, and the serialization facts read from it for one
 * operation.
 */

/** Any JSON value found in the source contract. */
export type ContractValue =
  | string
  | number
  | boolean
  | null
  | ContractNode
  | ContractValue[]

/** A JSON object of the source contract, such as a path item, a parameter or a schema. */
export interface ContractNode {
  readonly [key: string]: ContractValue | undefined
}

/** OpenAPI serialization of one query parameter or one form body field. */
export interface ParameterEncoding {
  /** OpenAPI `style`, such as `form` or `deepObject`. */
  readonly style: string

  /** OpenAPI `explode`, with the style's default already applied. */
  readonly explode: boolean
}

/** Encodings by wire name: the query parameter name or the form field name. */
export type EncodingMap = Readonly<Record<string, ParameterEncoding>>

/** What a multipart field holds: one file, several files, the MCP target's base64 wrapper, or other data. */
export type MultipartFieldKind = 'file' | 'files' | 'wrapper' | 'data'

/** The declared fields of one operation's multipart request body. */
export interface MultipartFields {
  /** The body's resolved schema, or `undefined` when the body is not multipart. */
  readonly schema: ContractNode | undefined

  /** Every property of the body, merged across `allOf` members, by field name. */
  readonly properties: ContractNode

  /** Names of the properties the body requires, merged across `allOf` members. */
  readonly required: readonly string[]

  /** Field names with what each holds, in declared order. */
  readonly kinds: ReadonlyArray<readonly [string, MultipartFieldKind]>

  /** True when the properties were merged from an `allOf` composition. */
  readonly isComposed: boolean
}
