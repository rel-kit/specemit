'use client'

/**
 * Section 03, the output previews: the `specemit preview` command, one tab per
 * preview view (Docs, SDK, API Reference, Scalar, MCP, Postman, the preview
 * site's own order) with its screenshot in the page theme (light, or dark
 * under `.dark`), and the walkthrough video when `previewVideo` is set. Every
 * image declares its intrinsic size and sits in a frame with the same aspect
 * ratio, so loading or switching theme never moves the layout. The video never autoplays, starts muted and
 * loads nothing until asked.
 */
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@specemit/ui'
import Image from 'next/image'
import { cliCommands } from './cli-commands'
import { CommandLine } from './command-line'
import { EdgeMarks } from './landing-shell'
import type { PreviewVideo } from './preview-media'
import { previewShots, previewVideo } from './preview-media'
import { SectionMarker } from './section-marker'

/** Page themes a capture exists for, light first. */
const themes = ['light', 'dark'] as const

/** Shows the light capture unless an ancestor has `.dark`, then the dark one. */
const themeClass = {
  light: 'block h-auto w-full dark:hidden',
  dark: 'hidden h-auto w-full dark:block',
} as const

/**
 * The walkthrough video with its poster; never autoplays.
 * @param props - The video to show.
 * @returns A captioned figure sized to the video.
 */
export const PreviewVideoSlot = ({ video }: { video: PreviewVideo }) => (
  <figure className="grid gap-0 border border-border bg-background">
    <video
      className="block h-auto w-full bg-muted"
      controls
      muted
      playsInline
      preload="none"
      poster={video.poster}
      width={video.width}
      height={video.height}
      aria-label={video.title}
      style={{ aspectRatio: `${video.width} / ${video.height}` }}
    >
      <source src={video.src} type="video/mp4" />
    </video>
    <figcaption className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
      {video.description}
    </figcaption>
  </figure>
)

export const PreviewSection = () => (
  <section
    className="grid scroll-mt-24 gap-7 border-b border-border px-5 py-12 md:px-8 md:py-16"
    id="preview"
    aria-labelledby="landing-preview-title"
  >
    <div className="grid gap-4 md:grid-cols-[minmax(0,0.55fr)_minmax(280px,0.45fr)] md:items-end">
      <div className="grid max-w-3xl gap-3">
        <SectionMarker>03 / 05 / Preview</SectionMarker>
        <h2
          className="text-3xl font-bold leading-tight text-foreground md:text-4xl"
          id="landing-preview-title"
        >
          Read every output before you commit it
        </h2>
      </div>
      <div className="grid gap-3">
        <p className="text-base leading-7 text-muted-foreground">
          One local, view-only site for the output folder. These are its six
          views for the Swagger Petstore example.
        </p>
        <CommandLine command={cliCommands.preview} />
      </div>
    </div>

    <Tabs defaultValue={previewShots[0]?.id ?? 'docs'} className="grid gap-3">
      <TabsList
        aria-label="Preview views"
        className="flex h-auto w-full flex-wrap justify-start rounded-none bg-muted p-1 sm:w-fit"
      >
        {previewShots.map((shot) => (
          <TabsTrigger
            key={shot.id}
            value={shot.id}
            className="min-h-9 rounded-sm px-3"
          >
            {shot.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {previewShots.map((shot, index) => (
        <TabsContent key={shot.id} value={shot.id} className="mt-0">
          <figure className="relative border border-border bg-background">
            <EdgeMarks />
            {/* Both captures are in the markup; the page theme (`.dark`) shows one
                and display:none keeps the other out of the layout and the
                accessibility tree. Same declared size, so nothing shifts. */}
            {themes.map((theme) => (
              <Image
                key={theme}
                src={shot.src[theme]}
                alt={shot.alt}
                width={shot.width}
                height={shot.height}
                sizes="(max-width: 1110px) calc(100vw - 42px), 1044px"
                className={themeClass[theme]}
                loading={index === 0 && theme === 'light' ? 'eager' : 'lazy'}
                draggable={false}
              />
            ))}
            <figcaption className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
              <span className="font-semibold text-foreground">
                {shot.label}
              </span>
              <code className="truncate font-mono text-xs text-muted-foreground">
                localhost:4400{shot.route}
              </code>
            </figcaption>
          </figure>
        </TabsContent>
      ))}
    </Tabs>

    {previewVideo ? <PreviewVideoSlot video={previewVideo} /> : null}
  </section>
)
