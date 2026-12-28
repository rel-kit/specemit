/**
 * Names that cannot be declared as a TypeScript type alias. An enum declared
 * inline on a property is exported under the property's name, and contracts
 * name properties `default` (DigitalOcean, Vercel) or `object` (OpenAI,
 * Stripe); `export type default = ...` does not parse and `export type object`
 * is rejected by the compiler. `enumMeta` in `enum.ts` runs the name through
 * `safeTypeAliasName`, which prefixes such a name with `_`, the convention
 * `getSchemasMeta` already uses for component schemas named after a keyword.
 */
import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'

/** Built-in type names the compiler refuses as a type alias name. */
const builtInTypeNames: ReadonlySet<string> = new Set([
  'any',
  'bigint',
  'boolean',
  'never',
  'number',
  'object',
  'string',
  'symbol',
  'undefined',
  'unknown',
  'void',
])

/**
 * Make a name usable as an exported type alias.
 * @param name - A valid identifier taken from the contract.
 * @returns `name`, or `_name` when it is a reserved word or a built-in type name.
 */
/**
 * Reserved words, matched without the shared pattern's `g` flag: its
 * `lastIndex` state would make repeated tests unreliable.
 */
const reservedWord = new RegExp(reservedWordsRegExp.source)

export const safeTypeAliasName = (name: string): string =>
  builtInTypeNames.has(name) || reservedWord.test(name) ? `_${name}` : name
