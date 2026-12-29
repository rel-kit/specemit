/**
 * Finds credentials written into a raw JSON request body and replaces them
 * with a placeholder. Collections often keep a login or token request whose
 * body holds a real `client_secret` or `password`; the import copies a
 * request body into the OpenAPI example of its operation, and every merged
 * request becomes a named example, so such a value would reach the generated
 * document, SDK docs and MCP server.
 *
 * `redactBodySecrets` rewrites the body text in place of a parse-and-print
 * round trip, which keeps the author's formatting and also works for bodies
 * with unquoted Postman variables that are not valid JSON. A member is
 * redacted when its name is on the allow-list, at any depth; a value that is
 * already a `{{variable}}` stays. `bareCredential` extracts the token of an
 * `Authorization` value so the same token can be scrubbed where it appears
 * alone. `postman-input.ts` calls both while it redacts a collection; both
 * are pure.
 */
import type { BodyRedaction } from './postman-body-secrets.types'

/**
 * Member names whose value is a credential, compared in lower case without
 * separators: `client_secret`, `clientSecret` and `Client-Secret` are all
 * `clientsecret`.
 */
const secretMembers = new Set([
  'accesstoken',
  'apikey',
  'apisecret',
  'apitoken',
  'authorization',
  'authtoken',
  'bearertoken',
  'clientsecret',
  'idtoken',
  'passwd',
  'password',
  'privatekey',
  'refreshtoken',
  'secret',
  'secretkey',
  'serverkey',
  'token',
])

/**
 * Tell whether a member or element name is one whose value is a credential.
 * @param name - Name as the body writes it, in any case and with any of the separators `-`, `_`, `.` or a space.
 * @returns True when the name without separators is on the list above.
 */
export const isSecretMember = (name: string): boolean =>
  secretMembers.has(name.toLowerCase().replace(/[-_.\s]/g, ''))

/** A JSON member with a string or number value: name, separator, value. */
const member = /"((?:[^"\\]|\\.)*)"(\s*:\s*)("(?:[^"\\]|\\.)*"|-?\d[\d.eE+-]*)/g

/** A string literal that holds nothing but one Postman variable. */
const variableLiteral = /^"\s*\{\{[^{}]+\}\}\s*"$/

/**
 * Replace the credentials inside a raw JSON request body.
 * @param raw - Body text as the collection stores it.
 * @param placeholder - Builds the placeholder for a member name.
 * @returns The rewritten text and, for each replaced value, its member name
 * and the literal that was removed. Text without such members is returned
 * unchanged with an empty list.
 */
export const redactBodySecrets = (
  raw: string,
  placeholder: (name: string) => string,
): BodyRedaction => {
  const removed: { name: string; value: string }[] = []
  const text = raw.replace(
    member,
    (whole: string, name: string, separator: string, value: string) => {
      const empty = value === '""'
      if (!isSecretMember(name) || empty || variableLiteral.test(value))
        return whole
      removed.push({ name, value: value.replace(/^"|"$/g, '') })
      return `"${name}"${separator}"${placeholder(name)}"`
    },
  )
  return { text, removed }
}

/**
 * Read the credential out of an `Authorization`-style value.
 * @param value - Field value such as `Bearer abc123def` or `Basic dXNlcjpw`.
 * @returns The part after the scheme word when it is a literal of eight or
 * more characters, otherwise `undefined`. Shorter tokens are left alone: as
 * a search text they would match unrelated words.
 */
export const bareCredential = (value: string): string | undefined => {
  const token = /^\s*(?:bearer|basic|token)\s+(\S+)\s*$/i.exec(value)?.[1]
  return token && token.length >= 8 && !token.includes('{{') ? token : undefined
}
