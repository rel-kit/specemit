/** Types for `text.ts`. */

/** Frontmatter fields the viewer reads, and the text after the frontmatter. */
export type PageSource = {
  readonly body: string
  readonly title: string | undefined
  readonly description: string | undefined
}
