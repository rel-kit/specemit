/** The blocks a documentation page is split into, and its headings. */

/** One list item with the items indented below it. */
export type ListItem = {
  readonly content: string
  /** Whether its marker is a number. */
  readonly ordered: boolean
  readonly children: ReadonlyArray<ListItem>
}

/** One block of a page, in reading order. */
export type MarkdownBlock =
  | { readonly kind: 'banner'; readonly content: string }
  | {
      readonly kind: 'heading'
      readonly content: string
      readonly id: string
      readonly level: number
    }
  | { readonly kind: 'paragraph'; readonly content: string }
  | {
      readonly kind: 'list'
      readonly items: ReadonlyArray<ListItem>
    }
  | {
      readonly kind: 'table'
      readonly headers: ReadonlyArray<string>
      readonly rows: ReadonlyArray<ReadonlyArray<string>>
    }
  | {
      readonly kind: 'code'
      readonly code: string
      readonly language: string | undefined
      readonly title: string | undefined
    }
  | {
      readonly kind: 'mermaid'
      readonly source: string
      readonly title: string | undefined
    }

/** A heading listed under "On this page". */
export type PageHeading = {
  readonly depth: number
  readonly id: string
  readonly text: string
}

/** A parsed page body. */
export type ParsedMarkdown = {
  readonly blocks: ReadonlyArray<MarkdownBlock>
  readonly headings: ReadonlyArray<PageHeading>
  /** Text of the first level-one heading. */
  readonly title: string | undefined
}

/** One block read from the lines, and the line after it. */
export type BlockRead = {
  readonly block: MarkdownBlock
  readonly next: number
}
