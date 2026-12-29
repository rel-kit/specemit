/**
 * Replaces the credentials a saved response returns, so they are not copied
 * into the response example of the generated document (issue 61). Until now
 * a secret in a saved response was scrubbed only when the same literal also
 * appeared in a request.
 *
 * `redactSavedResponse` is called by the redaction walk in
 * `postman-input.ts` for every node. For a saved response with a text body
 * it replaces the value of each JSON member, the way `postman-body-secrets.ts`
 * does for a request body, and the text of each XML element
 * (`<access_token>abc</access_token>`) whose name is a credential name. A
 * numeric member value becomes a placeholder string too, which only changes
 * the example.
 *
 * Each replacement may also hand its literal to the walk's collection-wide
 * replace map. That happens only for a distinctive literal: at least eight
 * characters, not a number, and not one repeated character. A short value, a
 * number or a mask such as `********` would otherwise be replaced wherever
 * the same text happens to occur in an unrelated place.
 *
 * Pure apart from rewriting the `body` of the node it is given.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { isSecretMember, redactBodySecrets } from './postman-body-secrets'
import type { SavedResponseRedaction } from './postman-saved-responses.types'

/** Pointer of a saved response: an entry of an item's `response` list. */
const savedResponse = /\/response\/\d+$/

/** An XML element that holds only text: name, attributes, text. */
const textElement = /<([A-Za-z_][\w.:-]*)(\s[^<>]*)?>([^<>]+)<\/\1\s*>/g

/** Text that is nothing but one Postman variable. */
const variableText = /^\s*\{\{[^{}]+\}\}\s*$/

/** Shortest literal that is replaced wherever the collection repeats it. */
const minScrubLength = 8

/**
 * Tell whether a removed literal may be replaced across the whole collection.
 * @param literal - Credential value as the body wrote it, without quotes.
 * @returns True for eight or more characters that are neither a number nor one character repeated.
 */
const isDistinctive = (literal: string): boolean =>
  literal.length >= minScrubLength &&
  new Set(literal).size > 1 &&
  !/^-?\d[\d.eE+-]*$/.test(literal)

/**
 * Replace the text of XML elements named like a credential.
 * @param body - Response body text.
 * @param placeholder - Builds the placeholder for an element name.
 * @returns The rewritten text and the replaced elements in body order; a namespace prefix is not part of the name. Text that is blank or already a variable stays.
 */
const redactXmlElements = (
  body: string,
  placeholder: (name: string) => string,
) => {
  const removed: { name: string; value: string }[] = []
  const text = body.replace(
    textElement,
    (whole: string, tag: string, attributes = '', content: string) => {
      const name = tag.slice(tag.indexOf(':') + 1)
      const isKept = content.trim() === '' || variableText.test(content)
      if (!isSecretMember(name) || isKept) return whole
      removed.push({ name, value: content.trim() })
      return `<${tag}${attributes}>${placeholder(name)}</${tag}>`
    },
  )
  return { text, removed }
}

/**
 * Replace the credentials inside the text body of a saved response.
 * @param node - Collection node the redaction walk is visiting; its `body` is rewritten when the node is a saved response.
 * @param pointer - JSON Pointer of that node.
 * @param placeholder - Builds the placeholder for a member name.
 * @returns One entry per replaced JSON member or XML element, in body order; empty for any other node and for a body without credentials.
 */
export const redactSavedResponse = (
  node: JsonObject,
  pointer: string,
  placeholder: (name: string) => string,
): SavedResponseRedaction[] => {
  if (!savedResponse.test(pointer) || typeof node.body !== 'string') return []
  const members = redactBodySecrets(node.body, placeholder)
  const elements = redactXmlElements(members.text, placeholder)
  node.body = elements.text
  return [...members.removed, ...elements.removed].map(({ name, value }) => ({
    message: `The \`${name}\` member of a saved response body carries a credential. Its value was replaced with \`${placeholder(name)}\` in every output.`,
    pointer: `${pointer}/body`,
    scrub: isDistinctive(value) ? [value, placeholder(name)] : undefined,
  }))
}
