/** Search over the generated pages: the sidebar button (⌘K or Ctrl+K) and its dialog. */
import { Button } from '@specemit/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@specemit/ui/components/dialog'
import { Kbd } from '@specemit/ui/components/kbd'
import { cn } from '@specemit/ui/lib/utils'
import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DocsData } from '../preview-data.types'
import { SearchPanel } from './search-panel'

/**
 * Opens on ⌘K or Ctrl+K anywhere on the page.
 * @param onOpen - Called for the shortcut.
 */
const useSearchShortcut = (onOpen: () => void) => {
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k')
        return
      event.preventDefault()
      onOpen()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [onOpen])
}

/** The search button and its dialog. */
export const DocsSearch = ({
  className,
  compact,
  docs,
  onSelect,
  onOpen,
  open,
}: {
  readonly className?: string
  /** Show the icon only. */
  readonly compact: boolean
  readonly docs: DocsData
  readonly onSelect: (pageId: string) => void
  readonly onOpen: (open: boolean) => void
  readonly open: boolean
}) => (
  <>
    <Button
      aria-label={compact ? 'Search documentation' : undefined}
      className={cn(
        'h-9 rounded-lg border border-neutral-200 bg-white/70 text-[13px] font-normal text-neutral-500 shadow-none transition hover:bg-white hover:text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950',
        compact
          ? 'grid size-7 place-items-center border-0 bg-transparent p-0 hover:bg-neutral-100'
          : 'flex w-full items-center gap-2 px-2.5',
        className,
      )}
      onClick={() => onOpen(true)}
      type="button"
      variant="outline"
    >
      <Search aria-hidden="true" className="shrink-0" size={15} />
      {compact ? null : (
        <>
          <span className="min-w-0 flex-1 text-left">Search</span>
          <Kbd className="gap-1 rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 text-[11px] text-neutral-500 shadow-sm">
            <span aria-hidden="true">⌘</span>
            <span>K</span>
          </Kbd>
        </>
      )}
    </Button>
    <Dialog onOpenChange={onOpen} open={open}>
      <DialogContent
        aria-describedby={undefined}
        className="grid w-[calc(100%-1rem)] gap-0 overflow-hidden rounded-xl border border-neutral-200 bg-white p-0 shadow-2xl sm:max-w-[640px]"
        overlayClassName="bg-black/25 backdrop-blur-sm"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Search documentation</DialogTitle>
        <SearchPanel
          docs={docs}
          onClose={() => onOpen(false)}
          onSelect={(pageId) => {
            onOpen(false)
            onSelect(pageId)
          }}
        />
      </DialogContent>
    </Dialog>
  </>
)

/**
 * The search dialog's state, opened by the shortcut or a button.
 * @returns Whether it is open, and its setter.
 */
export const useDocsSearch = () => {
  const [open, setOpen] = useState(false)
  const [show] = useState(() => () => setOpen(true))
  useSearchShortcut(show)
  return { open, setOpen }
}
