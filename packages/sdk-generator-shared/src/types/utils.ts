/**
 * Extract from array contract used by portable generator contracts.
 * @typeParam T - Value or model type carried through the input and result.
 * @typeParam Discriminator - Generic contract preserved by this declaration.
 */
type ExtractFromArray<T, Discriminator> = T extends Discriminator ? T : never

/**
 * Accepts an array of elements union and attempts to extract only objects.
 * For example, Array<string | number | { id: string }> would result in
 * Array<{ id: string }>.
 * @typeParam T - Value or model type carried through the input and result.
 * @typeParam Discriminator - Generic contract preserved by this declaration.
 */
export type ExtractArrayOfObjects<T, Discriminator> =
  T extends Array<infer U>
    ? Array<ExtractFromArray<U, Discriminator>>
    : T extends ReadonlyArray<infer U>
      ? ReadonlyArray<ExtractFromArray<U, Discriminator>>
      : never
