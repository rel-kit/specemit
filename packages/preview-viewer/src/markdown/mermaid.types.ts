/** Types for `mermaid.tsx`. */

/** What the frame shows: nothing yet, the image, or a failure. */
export type Drawing =
  | { readonly state: 'drawing' }
  | { readonly state: 'ready'; readonly src: string }
  | { readonly state: 'failed' }
