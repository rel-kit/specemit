/** The API Reference view: operations per resource group, and every operation in one table. */
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@specemit/ui/components/table'
import { MethodBadge } from '../method-badge'
import type { DocsPage } from '../preview-data.types'
import { pageHref } from '../use-location'
import type { OperationPage } from './reference-view.types'

/**
 * Operations per resource group, largest group first.
 * @param pages - Operation pages.
 * @returns Group names with their counts.
 */
const groupCounts = (
  pages: ReadonlyArray<OperationPage>,
): Array<readonly [string, number]> => {
  const counts = new Map<string, number>()
  for (const { operation } of pages)
    counts.set(operation.tag, (counts.get(operation.tag) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

/** One operation; its name opens the operation's page. */
const OperationRow = ({
  onSelectPage,
  page,
}: {
  readonly onSelectPage: (pageId: string) => void
  readonly page: OperationPage
}) => (
  <TableRow>
    <TableCell className="w-24 align-top">
      <MethodBadge method={page.operation.method} />
    </TableCell>
    <TableCell className="max-w-sm align-top font-mono text-xs text-slate-700">
      {page.operation.path}
    </TableCell>
    <TableCell className="align-top">
      <a
        className="font-medium text-slate-950 underline-offset-4 hover:underline"
        href={pageHref(page.id)}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return
          event.preventDefault()
          onSelectPage(page.id)
        }}
      >
        {page.title}
      </a>
      <p className="mt-1 font-mono text-xs text-slate-500">
        {page.operation.operationId}
      </p>
    </TableCell>
    <TableCell className="align-top text-xs text-slate-500">
      {page.operation.statuses.join(', ') || 'default'}
    </TableCell>
  </TableRow>
)

/** The twelve largest resource groups. */
const GroupCards = ({
  groups,
}: {
  readonly groups: ReadonlyArray<readonly [string, number]>
}) => (
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    {groups.slice(0, 12).map(([group, count]) => (
      <div
        className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3"
        key={group}
      >
        <p className="truncate text-sm font-semibold text-slate-950">{group}</p>
        <p className="mt-1 text-xs text-slate-500">
          {count} operation{count === 1 ? '' : 's'}
        </p>
      </div>
    ))}
  </div>
)

/** Every operation. */
const OperationTable = ({
  onSelectPage,
  pages,
}: {
  readonly onSelectPage: (pageId: string) => void
  readonly pages: ReadonlyArray<OperationPage>
}) => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Method</TableHead>
        <TableHead>Path</TableHead>
        <TableHead>Operation</TableHead>
        <TableHead>Responses</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {pages.map((page) => (
        <OperationRow key={page.id} onSelectPage={onSelectPage} page={page} />
      ))}
    </TableBody>
  </Table>
)

/** The API Reference view. */
export const ReferenceView = ({
  onSelectPage,
  pages,
  title,
}: {
  readonly onSelectPage: (pageId: string) => void
  readonly pages: ReadonlyArray<DocsPage>
  readonly title: string
}) => {
  const operations = pages.filter(
    (page): page is OperationPage => page.operation !== undefined,
  )
  const groups = groupCounts(operations)
  return (
    <section
      aria-label="API Reference"
      className="min-h-0 flex-1 overflow-auto bg-white px-5 py-8 md:px-8"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 text-slate-950">
        <header className="grid gap-3 border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase text-slate-500">
            API Reference
          </p>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-3xl font-bold tracking-normal">{title}</h1>
            <p className="text-sm text-slate-500">
              {operations.length} operations · {groups.length} groups
            </p>
          </div>
        </header>
        <GroupCards groups={groups} />
        <OperationTable onSelectPage={onSelectPage} pages={operations} />
      </div>
    </section>
  )
}
