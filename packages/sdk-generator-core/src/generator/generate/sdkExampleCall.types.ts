/**
 * Types for `sdkExampleCall.ts`: the one real generated call that the SDK
 * README and the SDK configuration docs use in their examples, and the cost
 * figures used to choose it.
 */

/** A real call on the generated client, used in documentation examples. */
export type SdkExampleCall = {
  /** Accessor of the resource the call belongs to, such as `sdk.pet` or `sdk.api.berries`. */
  readonly resourcePath: string
  /** The call as formatted TypeScript lines, starting with `const result = await `. */
  readonly callLines: readonly string[]
}

/** What makes an operation a short, safe example. */
export type SdkExampleCost = {
  /** HTTP method in any casing; `GET` is preferred. */
  readonly method: string
  /** Number of inputs the call needs; fewer is preferred. */
  readonly inputs: number
}
