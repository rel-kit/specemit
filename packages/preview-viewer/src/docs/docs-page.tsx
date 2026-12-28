/**
 * One documentation page: its file and state, title, description, the copy
 * button and the rendered body. The first heading and paragraph are left out
 * when they repeat the title and description.
 */
import { Badge } from '@specemit/ui/components/badge'
import { useMemo } from 'react'
import type { MarkdownBlock, ParsedMarkdown } from '../markdown/blocks.types'
import { Inline, type InlineLinks } from '../markdown/inline'
import { MarkdownBlocks } from '../markdown/markdown-blocks'
import { comparableText, type PageSource } from '../markdown/text'
import type { DocsPage as DocsPageData } from '../preview-data.types'
import { CopyMarkdownButton } from './copy-markdown-button'

/** Format of a page's modification date. */
const dates = new Intl.DateTimeFormat('en', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

/** Typography of page content; the MCP and Postman views share it. */
export const articleStyles =
  'text-slate-950 [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-slate-100 [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.9em] [&_:not(pre)>code]:[overflow-wrap:anywhere] [&_a]:font-semibold [&_a]:text-slate-950 [&_a]:underline [&_a]:decoration-slate-300 [&_a]:underline-offset-4 [&_a:hover]:decoration-slate-950 [&_h1]:mb-5 [&_h1]:text-4xl [&_h1]:font-bold [&_h1]:leading-tight max-md:[&_h1]:text-3xl [&_h2]:mt-10 [&_h2]:border-t [&_h2]:border-slate-200 [&_h2]:pt-8 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mt-8 [&_h3]:text-xl [&_h3]:font-bold [&_h4]:mt-6 [&_h4]:text-base [&_h4]:font-bold [&_li]:leading-7 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:leading-7 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6'

/**
 * Drop the heading and paragraph that repeat the title and description.
 * @param blocks - Page blocks.
 * @param title - Title shown above the body.
 * @param description - Description shown above the body, if any.
 * @returns The blocks to render.
 */
const withoutRepeats = (
  blocks: ReadonlyArray<MarkdownBlock>,
  title: string,
  description: string | undefined,
): MarkdownBlock[] => {
  const heading = blocks.find(
    (block) =>
      block.kind === 'heading' &&
      block.level === 1 &&
      comparableText(block.content) === comparableText(title),
  )
  const first = blocks.find((block) => block.kind === 'paragraph')
  const repeated =
    description &&
    first?.kind === 'paragraph' &&
    comparableText(first.content) === comparableText(description)
      ? first
      : undefined
  return blocks.filter((block) => block !== heading && block !== repeated)
}

/** The file, its kind, and whether someone edited it. */
const PageMeta = ({ page }: { readonly page: DocsPageData }) => (
  <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-500">
    <code>{page.file}</code>
    <Badge variant="secondary">{page.kind}</Badge>
    <Badge variant="outline">{page.editedAt ? 'User' : 'SDK'}</Badge>
    <span>
      Last edited{' '}
      {page.editedAt
        ? dates.format(new Date(page.editedAt))
        : 'during generation'}
    </span>
  </div>
)

/** A documentation page. */
export const DocsPage = ({
  links,
  page,
  parsed,
  source,
}: {
  readonly links: InlineLinks
  readonly page: DocsPageData
  readonly parsed: ParsedMarkdown
  readonly source: PageSource
}) => {
  const title = parsed.title ?? page.title
  const blocks = useMemo(
    () => withoutRepeats(parsed.blocks, title, source.description),
    [parsed, source, title],
  )
  return (
    <article className={`mx-auto w-full max-w-[860px] ${articleStyles}`}>
      <PageMeta page={page} />
      <h1 className="[overflow-wrap:anywhere]">{title}</h1>
      {source.description ? (
        <p className="max-w-3xl text-lg leading-8 text-slate-600">
          <Inline links={links}>{source.description}</Inline>
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <CopyMarkdownButton markdown={page.markdown} />
      </div>
      <MarkdownBlocks blocks={blocks} links={links} />
    </article>
  )
}
