/** The viewer's header: one tab per generated output, and the API's name and size. */
import { Tabs, TabsList, TabsTrigger } from '@specemit/ui/components/tabs'
import type { PreviewData } from './preview-data.types'
import type { ViewTab } from './header.types'
import { viewIds, type ViewId } from './use-location'

/**
 * The last tab: the Postman collection, or the OpenAPI files when there is no
 * collection.
 * @param data - Preview data.
 * @returns At most one tab.
 */
const downloadTabs = (data: PreviewData): ViewTab[] => {
  if (data.postman) return [{ id: 'postman', label: 'Postman' }]
  return data.openapi ? [{ id: 'postman', label: 'OpenAPI' }] : []
}

/**
 * The tabs an output has.
 * @param data - Preview data.
 * @returns A tab for each generated target, in display order.
 */
export const viewTabs = (data: PreviewData): ViewTab[] => [
  ...(data.docs
    ? ([
        { id: 'docs', label: 'Docs' },
        { id: 'reference', label: 'API Reference' },
      ] as const)
    : []),
  ...(data.scalar ? ([{ id: 'scalar', label: 'Scalar' }] as const) : []),
  ...(data.mcp ? ([{ id: 'mcp', label: 'MCP' }] as const) : []),
  ...downloadTabs(data),
]

/** The header. */
export const Header = ({
  active,
  data,
  onViewChange,
}: {
  readonly active: ViewId | undefined
  readonly data: PreviewData
  readonly onViewChange: (view: ViewId) => void
}) => (
  <header className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 max-md:flex-col max-md:items-stretch max-md:gap-2 max-md:py-2">
    <Tabs
      onValueChange={(value) => {
        const view = viewIds.find((id) => id === value)
        if (view) onViewChange(view)
      }}
      value={active ?? ''}
    >
      <TabsList
        aria-label="Generated outputs"
        className="h-auto min-h-8 flex-wrap justify-start gap-1 max-sm:gap-0 rounded-none border-0 bg-transparent p-0 text-slate-600"
      >
        {viewTabs(data).map((tab) => (
          <TabsTrigger
            className="min-h-8 flex-none rounded-full border border-transparent px-3 py-1.5 max-sm:px-2 text-left text-[13px] font-semibold text-slate-600 shadow-none transition hover:bg-slate-100 hover:text-slate-950 data-[state=active]:border-slate-200 data-[state=active]:bg-white data-[state=active]:text-slate-950 data-[state=active]:shadow-sm"
            key={tab.id}
            value={tab.id}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
    <p className="min-w-0 truncate px-1 text-xs text-slate-500 md:text-right">
      <span className="font-semibold text-slate-700">{data.title}</span>
      {data.operationCount === undefined ? null : (
        <span className="ml-2">{data.operationCount} operations</span>
      )}
    </p>
  </header>
)
