/** The sidebar's page tree; a resource group opens when it holds the current page. */
import { Button } from '@specemit/ui/components/button'
import { cn } from '@specemit/ui/lib/utils'
import { ChevronRight, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DocsNavItem } from '../preview-data.types'
import type { NavProps } from './nav-tree.types'
import { containsPage } from './navigation'

/** The row of a page or group; a group's row opens and closes it. */
const NavButton = ({
  item,
  onClick,
  open,
  selected,
}: {
  readonly item: DocsNavItem
  readonly onClick: () => void
  readonly open: boolean
  readonly selected: boolean
}) => (
  <Button
    aria-current={selected ? 'page' : undefined}
    aria-expanded={item.children ? open : undefined}
    className={cn(
      'flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium leading-snug text-neutral-500 shadow-none transition hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950',
      selected &&
        'bg-black font-semibold text-white hover:bg-black/90 hover:text-white/90',
    )}
    onClick={onClick}
    type="button"
    variant={selected ? 'secondary' : 'ghost'}
  >
    <span className="flex min-w-0 items-center gap-2">
      <FileText
        aria-hidden="true"
        className="shrink-0 text-neutral-400"
        size={14}
      />
      <span className="min-w-0 truncate" title={item.title}>
        {item.title}
      </span>
    </span>
    {item.children ? (
      <ChevronRight
        aria-hidden="true"
        className={cn('shrink-0 transition-transform', open && 'rotate-90')}
        size={14}
      />
    ) : null}
  </Button>
)

/** One page, or one group with its pages. */
const NavNode = ({
  item,
  onSelect,
  selectedPageId,
}: NavProps & { readonly item: DocsNavItem }) => {
  const holdsPage = containsPage(item, selectedPageId)
  const [open, setOpen] = useState(holdsPage)
  useEffect(() => {
    if (holdsPage) setOpen(true)
  }, [holdsPage])

  return (
    <li>
      <NavButton
        item={item}
        onClick={() =>
          item.children ? setOpen((value) => !value) : onSelect(item.id)
        }
        open={open}
        selected={!item.children && holdsPage}
      />
      {item.children && open ? (
        <ul className="my-1 ml-3 border-l border-neutral-200 pl-2">
          {item.children.map((child) => (
            <NavNode
              item={child}
              key={child.id}
              onSelect={onSelect}
              selectedPageId={selectedPageId}
            />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

/** The whole tree. */
export const NavTree = ({
  items,
  onSelect,
  selectedPageId,
}: NavProps & { readonly items: ReadonlyArray<DocsNavItem> }) => (
  <nav aria-label="Documentation pages">
    <ul className="space-y-1">
      {items.map((item) => (
        <NavNode
          item={item}
          key={item.id}
          onSelect={onSelect}
          selectedPageId={selectedPageId}
        />
      ))}
    </ul>
  </nav>
)
