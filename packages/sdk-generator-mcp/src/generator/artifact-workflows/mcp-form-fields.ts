/**
 * Field serializers for the form bodies the served MCP runtime sends
 * (`mcp-runtime.ts`). They follow the same rules as the SDK transport's
 * `serializeParameter` template, so a tool call and the SDK method put the
 * same bytes on the wire.
 *
 * A form-urlencoded field with a declared `encoding` follows its `style` and
 * `explode`: `deepObject` writes brackets and indexes arrays (`tags[0]=a`),
 * an exploded `form` object sends its members under their own names
 * (`city=Riyadh`) and an exploded array repeats its key, and a non-exploded
 * value is one pair joined by a comma, `|` (pipeDelimited) or a space
 * (spaceDelimited). Without an encoding an array repeats its key and a
 * nested object uses bracket notation (`address[city]=Riyadh`), so the parent
 * key is never lost. `null` and `undefined` mean "not sent" in both form
 * kinds: they yield no pair here and no part in a multipart body.
 *
 * The functions are pure and synchronous and never throw.
 */
import type {
  FormFieldEncoding,
  FormFieldPair,
  FormFields,
  FormFieldValue,
} from './mcp-form-fields.types'

/** Delimiters of the non-exploded styles; every other style joins with a comma. */
const delimiters: Readonly<Record<string, string>> = {
  pipeDelimited: '|',
  spaceDelimited: ' ',
}

/**
 * Tell whether a value has members of its own.
 * @param value - Field value.
 * @returns True for an array and for a plain object; false for a `Date`.
 */
const isNested = (
  value: FormFieldValue,
): value is FormFieldValue[] | FormFields =>
  typeof value === 'object' && value !== null && !(value instanceof Date)

/**
 * Tell whether a value is sent at all.
 * @param value - Field value or member.
 * @returns False for `null` and `undefined`.
 */
const isSent = (value: FormFieldValue): boolean =>
  value !== undefined && value !== null

/**
 * Write one value inside a delimited list.
 * @param value - Item of a non-exploded array or object.
 * @returns Its text; a nested item is sent as JSON text, since OpenAPI defines no form for it.
 */
const itemText = (value: FormFieldValue): string => {
  if (value instanceof Date) return value.toISOString()
  return isNested(value) ? JSON.stringify(value) : String(value)
}

/**
 * Write a value in bracket notation.
 * @param key - Field name, or the bracketed path of a nested member.
 * @param value - Field value; arrays and objects are walked to their leaves.
 * @param indexed - True to give array items their index (`key[0]`), false to repeat the key.
 * @returns Ordered unencoded pairs; empty for `null`, `undefined` and empty containers.
 */
const bracketPairs = (
  key: string,
  value: FormFieldValue,
  indexed: boolean,
): FormFieldPair[] => {
  if (!isSent(value)) return []
  if (Array.isArray(value))
    return value.flatMap((item, index) =>
      bracketPairs(indexed ? `${key}[${index}]` : key, item, indexed),
    )
  if (isNested(value))
    return Object.entries(value).flatMap(([name, item]) =>
      bracketPairs(`${key}[${name}]`, item, indexed),
    )
  return [[key, itemText(value)]]
}

/**
 * Serialize one field of a form-urlencoded body.
 * @param key - Field name.
 * @param value - Field value.
 * @param encoding - Declared encoding of the field, when the contract has one.
 * @returns Ordered unencoded pairs by the rules in the module overview; empty for `null` and `undefined`.
 */
export const formFieldPairs = (
  key: string,
  value: FormFieldValue,
  encoding?: FormFieldEncoding,
): FormFieldPair[] => {
  if (!isNested(value) || !encoding) return bracketPairs(key, value, false)
  if (encoding.style === 'deepObject') return bracketPairs(key, value, true)
  const delimiter = delimiters[encoding.style] ?? ','
  if (Array.isArray(value)) {
    const items = value.filter(isSent)
    return encoding.explode
      ? items.flatMap((item) => bracketPairs(key, item, false))
      : [[key, items.map(itemText).join(delimiter)]]
  }
  const members = Object.entries(value).filter(([, item]) => isSent(item))
  return encoding.explode
    ? members.flatMap(([name, item]) => bracketPairs(name, item, false))
    : [
        [
          key,
          members
            .flatMap(([name, item]) => [name, itemText(item)])
            .join(delimiter),
        ],
      ]
}

/**
 * List the values one multipart field contributes as parts.
 * @param value - Field value; an array contributes one part per item.
 * @returns The value or its items without `null` and `undefined`, which are not sent.
 */
export const multipartItems = (value: FormFieldValue): FormFieldValue[] =>
  (Array.isArray(value) ? value : [value]).filter(isSent)
