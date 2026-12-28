/** Types for `links.ts`. */

/** What a link in a page does. */
export type LinkTarget =
  | { readonly kind: 'page'; readonly pageId: string }
  | { readonly kind: 'heading'; readonly id: string }
  | { readonly kind: 'external'; readonly href: string }
