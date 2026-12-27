/**
 * Types for the Blume documentation materializer: its options and the files it
 * returns. Paths are relative to the documentation folder (the CLI's `docs/`
 * target folder) and use `/` separators.
 */
import type { DocumentationPage } from './model'

/** How `materializeBlumeDocumentation` shapes the site. */
export type BlumeDocumentationOptions = {
  /** Site and overview title; defaults to the API title from the model. */
  readonly title?: string | undefined
  /** Route segment every page mounts under (`blume.config.ts` `basePath`), such as `/docs`. */
  readonly basePath?: string | undefined
  /** Whether to write `blume.config.ts`; `false` writes content and `meta.ts` files only. */
  readonly blumeConfig: boolean
}

/** One file of the Blume documentation folder. */
export type BlumeDocumentationFile = {
  /** Path relative to the documentation folder, such as `reference/pet/add-pet.mdx`. */
  readonly path: string
  /** UTF-8 file contents ending with a newline. */
  readonly content: string
}

/** Where one model page is written and how navigation names it. */
export type BlumePagePlacement = {
  /** File path relative to the documentation folder. */
  readonly path: string
  /** Slug used in the parent folder's `meta.ts` `pages` array. */
  readonly slug: string
}

/** A tag and the placed pages of its operations, in navigation order. */
export type BlumeTagSection = {
  readonly page: DocumentationPage
  readonly slug: string
  readonly operations: ReadonlyArray<{
    readonly page: DocumentationPage
    readonly placement: BlumePagePlacement
  }>
}
