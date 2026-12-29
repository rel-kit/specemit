/**
 * Spells out the comparison symbols some contracts put in parameter names.
 * Twilio declares `DateSent`, `DateSent<` and `DateSent>` as three query
 * parameters; all three camel-case to `dateSent`. The SDK parser
 * (`parameterNames.ts` in the core package) and the MCP target
 * (`mcp-parameter-names.ts`) both call `spellOperators` before building an
 * identifier, so the two targets name such a parameter the same way:
 * `dateSentLt`, `dateSentGt`. Pure and synchronous.
 */

/** Comparison and filter symbols with their words, longest symbol first so `<=` wins over `<`. */
const operatorWords: ReadonlyArray<readonly [string, string]> = [
  ['<=', ' lte '],
  ['>=', ' gte '],
  ['!=', ' ne '],
  ['<', ' lt '],
  ['>', ' gt '],
  ['=', ' eq '],
  ['!', ' not '],
  ['~', ' like '],
  ['*', ' all '],
]

/**
 * Replace operator symbols in a wire name with words.
 * @param name - Parameter name as the contract writes it, such as `StartTime<`.
 * @returns The name with each symbol replaced by a spaced word, such as `StartTime lt `; the caller turns it into an identifier.
 */
export const spellOperators = (name: string): string =>
  operatorWords.reduce(
    (text, [symbol, word]) => text.replaceAll(symbol, word),
    name,
  )
