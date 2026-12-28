/** Renders the blocks of a documentation page. */
import { Alert, AlertDescription } from '@specemit/ui/components/alert'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@specemit/ui/components/table'
import { Info } from 'lucide-react'
import type { ListItem, MarkdownBlock } from './blocks.types'
import { CodePanel } from './code-panel'
import { FileList, isFileList } from './file-list'
import { Inline, type InlineLinks } from './inline'
import { Mermaid } from './mermaid'

/** A quoted note, shown as an information banner. */
const Banner = ({
  content,
  links,
}: {
  readonly content: string
  readonly links: InlineLinks
}) => (
  <Alert className="mb-8 flex min-h-20 w-full items-start gap-4 rounded-lg border border-blue-200 bg-blue-50 px-5 py-4 text-sm leading-6 text-slate-950 shadow-none">
    <span className="grid size-10 shrink-0 place-items-center rounded-md border border-blue-200 bg-white text-blue-700">
      <Info aria-hidden="true" size={20} />
    </span>
    <AlertDescription className="m-0 pt-1 text-pretty font-medium leading-6 text-slate-800">
      <Inline links={links}>{content}</Inline>
    </AlertDescription>
  </Alert>
)

/** A table that scrolls sideways when it does not fit. */
const BlockTable = ({
  block,
  links,
}: {
  readonly block: Extract<MarkdownBlock, { kind: 'table' }>
  readonly links: InlineLinks
}) => (
  <div className="overflow-x-auto rounded-lg border border-slate-200">
    <Table>
      <TableHeader>
        <TableRow>
          {block.headers.map((header, column) => (
            <TableHead key={`${column}:${header}`}>
              <Inline links={links}>{header}</Inline>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {block.rows.map((row, index) => (
          <TableRow key={`${index}:${row[0]}`}>
            {block.headers.map((header, column) => (
              <TableCell key={`${column}:${header}`}>
                <Inline links={links}>{row[column] ?? ''}</Inline>
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
)

/** A list with its nested lists. */
const BlockList = ({
  items,
  links,
}: {
  readonly items: ReadonlyArray<ListItem>
  readonly links: InlineLinks
}) => {
  const List = items[0]?.ordered ? 'ol' : 'ul'
  return (
    <List>
      {items.map((item, index) => (
        <li key={`${index}:${item.content}`}>
          <Inline links={links}>{item.content}</Inline>
          {item.children.length > 0 ? (
            <BlockList items={item.children} links={links} />
          ) : null}
        </li>
      ))}
    </List>
  )
}

/** One block of a page. */
const Block = ({
  block,
  links,
}: {
  readonly block: MarkdownBlock
  readonly links: InlineLinks
}) => {
  switch (block.kind) {
    case 'banner':
      return <Banner content={block.content} links={links} />
    case 'heading': {
      const Heading = (['h1', 'h2', 'h3'] as const)[block.level - 1] ?? 'h4'
      return (
        <Heading id={block.id}>
          <Inline links={links}>{block.content}</Inline>
        </Heading>
      )
    }
    case 'paragraph':
      return (
        <p>
          <Inline links={links}>{block.content}</Inline>
        </p>
      )
    case 'list':
      return isFileList(block.items) ? (
        <FileList items={block.items} />
      ) : (
        <BlockList items={block.items} links={links} />
      )
    case 'table':
      return <BlockTable block={block} links={links} />
    case 'mermaid':
      return <Mermaid source={block.source} title={block.title} />
    case 'code':
      return (
        <CodePanel
          code={block.code}
          language={block.language}
          title={block.title}
        />
      )
  }
}

/** Every block, in reading order. */
export const MarkdownBlocks = ({
  blocks,
  links,
}: {
  readonly blocks: ReadonlyArray<MarkdownBlock>
  readonly links: InlineLinks
}) => (
  <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-5">
    {blocks.map((block, index) => (
      <Block block={block} key={`${index}:${block.kind}`} links={links} />
    ))}
  </div>
)
