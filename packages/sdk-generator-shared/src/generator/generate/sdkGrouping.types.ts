/**
 * Types of `sdkGrouping.ts`, which names the two ways the generated SDK can
 * arrange its operations into resources.
 */

/**
 * How operations are arranged on the SDK entry object. `path` places an
 * operation by its first static path segment and its tag
 * (`sdk.chatPostMessage.chat.chatPostMessage`); `tag` places it under its
 * first tag alone (`sdk.chat.chatPostMessage`).
 */
export type SdkGrouping = 'path' | 'tag'
