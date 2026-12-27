/**
 * Dictionary contract used by portable generator contracts.
 * @typeParam T - Value or model type carried through the input and result.
 */
export interface Dictionary<T = unknown> {
  [key: string]: T
}
