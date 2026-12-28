/**
 * The Docs sidebar. From the `md` breakpoint it is a column that collapses to
 * a small floating bar. Below it, it is a bar above the page naming the
 * current page; tapping it opens the page tree over the content, and choosing
 * a page closes it again.
 */
import { Button } from '@specemit/ui/components/button'
import { cn } from '@specemit/ui/lib/utils'
import { Braces, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { useState } from 'react'
import { SpecemitMark } from '../specemit-mark'
import { NavTree } from './nav-tree'
import { DocsSearch, useDocsSearch } from './search'
import type { SidebarProps } from './sidebar.types'

/** Look shared by the sidebar's icon buttons. */
const iconButton =
  'grid shrink-0 place-items-center rounded-md text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950'

/** The API's name above the page tree. */
const ApiName = ({ title }: { readonly title: string }) => (
  <div className="mb-6 flex h-9 min-w-0 items-center gap-2 rounded-lg border border-neutral-200 bg-white/60 px-2.5 text-sm font-medium text-neutral-950">
    <Braces aria-hidden="true" className="shrink-0" size={16} />
    <span className="min-w-0 truncate">{title}</span>
  </div>
)

/** The bar and page tree of narrow screens. */
const CompactSidebar = ({
  docs,
  onSelect,
  pageTitle,
  search,
  selectedPageId,
}: SidebarProps & { readonly search: ReturnType<typeof useDocsSearch> }) => {
  const [open, setOpen] = useState(false)
  const select = (pageId: string) => {
    setOpen(false)
    onSelect(pageId)
  }
  const Icon = open ? X : Menu
  return (
    <div className="relative z-20 border-b border-neutral-200 bg-neutral-50 md:hidden">
      <div className="flex h-12 items-center gap-2 px-3">
        <button
          aria-controls="docs-pages"
          aria-expanded={open}
          className="flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left text-sm font-semibold text-neutral-950 transition hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-950"
          onClick={() => setOpen((value) => !value)}
          type="button"
        >
          <Icon aria-hidden="true" className="shrink-0" size={17} />
          <span className="min-w-0 truncate">{open ? 'Pages' : pageTitle}</span>
        </button>
        <DocsSearch
          className="size-9"
          compact
          docs={docs}
          onOpen={search.setOpen}
          onSelect={select}
          open={search.open}
        />
      </div>
      {open ? (
        <div
          className="absolute inset-x-0 top-full max-h-[65dvh] overflow-auto border-y border-neutral-200 bg-neutral-50 p-3 shadow-lg"
          id="docs-pages"
        >
          <NavTree
            items={docs.navigation}
            onSelect={select}
            selectedPageId={selectedPageId}
          />
        </div>
      ) : null}
    </div>
  )
}

/** The floating bar of a collapsed desktop sidebar. */
const CollapsedSidebar = ({
  docs,
  onCollapsedChange,
  onSelect,
  search,
}: SidebarProps & { readonly search: ReturnType<typeof useDocsSearch> }) => (
  <aside className="absolute left-4 top-4 z-30 inline-flex h-9 items-center rounded-xl border border-neutral-200 bg-white/90 p-1 shadow-[0_8px_24px_rgba(15,23,42,0.12)] backdrop-blur">
    <Button
      aria-expanded={false}
      aria-label="Expand sidebar"
      className={cn(iconButton, 'size-7')}
      onClick={() => onCollapsedChange(false)}
      size="icon-xs"
      type="button"
      variant="ghost"
    >
      <PanelLeftOpen aria-hidden="true" size={15} />
    </Button>
    <span aria-hidden="true" className="mx-1 h-5 w-px bg-neutral-200" />
    <DocsSearch
      compact
      docs={docs}
      onOpen={search.setOpen}
      onSelect={onSelect}
      open={search.open}
    />
  </aside>
)

/** The full desktop column. */
const ExpandedSidebar = ({
  apiTitle,
  docs,
  onCollapsedChange,
  onSelect,
  search,
  selectedPageId,
}: SidebarProps & { readonly search: ReturnType<typeof useDocsSearch> }) => (
  <aside className="min-w-0 overflow-auto border-r border-neutral-200 bg-neutral-50 px-3 py-5">
    <div className="mb-5 flex items-center justify-between gap-2">
      <a
        className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
        href="./"
      >
        <SpecemitMark className="h-6" />
        <span className="min-w-0 truncate">Specemit</span>
      </a>
      <Button
        aria-expanded
        aria-label="Collapse sidebar"
        className={cn(iconButton, 'size-8')}
        onClick={() => onCollapsedChange(true)}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <PanelLeftClose aria-hidden="true" size={16} />
      </Button>
    </div>
    <DocsSearch
      className="mb-3"
      compact={false}
      docs={docs}
      onOpen={search.setOpen}
      onSelect={onSelect}
      open={search.open}
    />
    <ApiName title={apiTitle} />
    <NavTree
      items={docs.navigation}
      onSelect={onSelect}
      selectedPageId={selectedPageId}
    />
  </aside>
)

/** The sidebar in the layout that fits the screen. */
export const DocsSidebar = ({
  narrow,
  ...props
}: SidebarProps & { readonly narrow: boolean }) => {
  const search = useDocsSearch()
  if (narrow) return <CompactSidebar {...props} search={search} />
  return props.collapsed ? (
    <CollapsedSidebar {...props} search={search} />
  ) : (
    <ExpandedSidebar {...props} search={search} />
  )
}
