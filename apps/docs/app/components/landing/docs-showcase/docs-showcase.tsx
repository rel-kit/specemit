'use client'

/**
 * The generated docs in one screenshot: an operation page, next to the menu
 * that lists every operation. Hub block `ovr-gallery-2` (7Ovr, MIT-0, see LICENSE.txt): its
 * browser frame and enlarge dialog.
 */
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@specemit/ui/dialog'
import { Maximize2 } from 'lucide-react'
import Image from 'next/image'
import { previewShots } from '../preview-media'
import { gutter } from '../gutter'

const shot = previewShots.find(({ id }) => id === 'operation')

export const DocsShowcase = () => {
  if (!shot) return null

  return (
    <section
      id="docs"
      aria-labelledby="docs-title"
      className={`velora-bento-features scroll-mt-16 ${gutter}`}
    >
      <div className="velora-bento-heading">
        <h2 id="docs-title" className="velora-bento-title">
          A docs page for every operation
        </h2>
        <p className="velora-bento-description">
          A real screenshot, generated from the full Swagger Petstore spec.
        </p>
      </div>

      <div className="mt-14 overflow-hidden rounded-[14px] bg-card ring-1 ring-foreground/10">
        <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-3 py-2 sm:px-4">
          <span aria-hidden="true" className="hidden gap-1.5 sm:flex">
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
          </span>
          <span className="min-w-0 flex-1 truncate rounded-md border border-border bg-background px-3 py-1.5 font-mono text-xs text-muted-foreground">
            localhost:4400{shot.route}
          </span>
        </div>

        <Dialog>
          <DialogTrigger
            aria-label="Enlarge the docs screenshot"
            className="group relative block w-full cursor-zoom-in bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <Image
              src={shot.src}
              alt={shot.alt}
              width={shot.width}
              height={shot.height}
              className="block h-auto w-full"
              draggable={false}
            />
            <span
              aria-hidden="true"
              className="absolute bottom-3 right-3 grid size-8 place-items-center rounded-md border border-border bg-background text-foreground motion-reduce:transition-none sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100"
            >
              <Maximize2 className="size-3.5" />
            </span>
          </DialogTrigger>
          <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 motion-reduce:animate-none sm:max-w-[min(1200px,calc(100vw-4rem))]">
            <div className="border-b border-border py-4 pl-4 pr-12">
              <DialogTitle className="text-base font-medium">
                Generated docs
              </DialogTitle>
              <DialogDescription className="sr-only">
                The docs page of one Petstore operation.
              </DialogDescription>
            </div>
            {/* Keeps the shot readable on a phone, where it scrolls sideways. */}
            <div
              role="region"
              aria-label="Docs screenshot"
              tabIndex={0}
              className="overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <Image
                src={shot.src}
                alt={shot.alt}
                width={shot.width}
                height={shot.height}
                className="block h-auto w-full min-w-[900px]"
                draggable={false}
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </section>
  )
}
