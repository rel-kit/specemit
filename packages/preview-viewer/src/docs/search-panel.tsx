/** The content of the search dialog: the query field and the matching pages. */
import { Button } from '@specemit/ui/components/button'
import { Input } from '@specemit/ui/components/input'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { DocsData } from '../preview-data.types'
import { matchEntries, searchEntries, type SearchEntry } from './navigation'

/** One matching page. */
const Result = ({
  entry,
  onSelect,
}: {
  readonly entry: SearchEntry
  readonly onSelect: (pageId: string) => void
}) => (
  <li>
    <button
      className="flex w-full min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-start transition hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950"
      onClick={() => onSelect(entry.pageId)}
      type="button"
    >
      <span className="w-full truncate text-sm font-semibold leading-5 text-neutral-950">
        {entry.title}
      </span>
      <span className="w-full truncate text-[13px] font-medium leading-4 text-slate-500">
        {entry.description}
      </span>
    </button>
  </li>
)

/** The query field and results; Enter opens the first result. */
export const SearchPanel = ({
  docs,
  onClose,
  onSelect,
}: {
  readonly docs: DocsData
  readonly onClose: () => void
  readonly onSelect: (pageId: string) => void
}) => {
  const [query, setQuery] = useState('')
  const entries = useMemo(() => searchEntries(docs), [docs])
  const results = useMemo(() => matchEntries(entries, query), [entries, query])

  return (
    <div className="overflow-hidden">
      <form
        className="flex min-h-14 items-center gap-2 border-b border-neutral-200 px-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (results[0]) onSelect(results[0].pageId)
        }}
      >
        <Search aria-hidden="true" className="text-neutral-500" size={20} />
        <Input
          aria-label="Search documentation"
          autoFocus
          className="min-h-0 min-w-0 flex-1 border-0 bg-transparent px-0 text-xl font-normal text-neutral-950 shadow-none outline-none placeholder:text-neutral-600 focus-visible:border-0 focus-visible:ring-0"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search"
          value={query}
        />
        <Button
          aria-label="Close search"
          className="h-8 rounded-md border border-neutral-200 bg-white px-2 font-mono text-[11px] font-medium text-neutral-500 shadow-none transition hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
          onClick={onClose}
          size="xs"
          type="button"
          variant="outline"
        >
          ESC
        </Button>
      </form>
      <div className="max-h-[min(430px,54vh)] overflow-y-auto px-3 py-2">
        {results.length > 0 ? (
          <ul className="flex flex-col">
            {results.map((entry) => (
              <Result entry={entry} key={entry.pageId} onSelect={onSelect} />
            ))}
          </ul>
        ) : (
          <p className="px-3 py-12 text-center text-sm text-slate-500">
            No pages match “{query.trim()}”.
          </p>
        )}
      </div>
    </div>
  )
}
