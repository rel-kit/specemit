/**
 * A Mermaid diagram in a titled frame, drawn as an image that zooms on click
 * (Fumadocs' `ImageZoom`). Mermaid loads on first use. A page may come from
 * someone else, so HTML in labels is limited to text formatting: no images,
 * links or frames. A diagram that cannot be drawn shows its source instead of
 * breaking the page.
 */
import { ImageZoom } from 'fumadocs-ui/components/image-zoom'
import { useEffect, useId, useState } from 'react'
import type { Drawing } from './mermaid.types'

/** HTML a label may use. Mermaid's `strict` level alone still loads images. */
const labelHtml = {
  ALLOWED_TAGS: ['b', 'br', 'code', 'em', 'i', 'p', 'span', 'strong', 'u'],
  ALLOWED_ATTR: ['class'],
}

/** Settings a diagram cannot change with `%%{init}%%`; replaces Mermaid's own list. */
const secure = [
  'dompurifyConfig',
  'maxEdges',
  'maxTextSize',
  'secure',
  'securityLevel',
  'startOnLoad',
  'suppressErrorRendering',
  'themeCSS',
]

/**
 * Draw a diagram.
 * @param id - Element id Mermaid may use while drawing.
 * @param source - Mermaid source.
 * @returns The diagram as an SVG data URL; rejects when the source is invalid.
 */
export const draw = async (id: string, source: string): Promise<string> => {
  const { default: mermaid } = await import('mermaid')
  mermaid.initialize({
    dompurifyConfig: labelHtml,
    fontFamily: 'inherit',
    secure,
    securityLevel: 'strict',
    startOnLoad: false,
    suppressErrorRendering: true,
    theme: 'default',
    themeCSS: 'margin: 0 auto;',
  })
  const { svg } = await mermaid.render(id, source.replaceAll('\\n', '\n'))
  // Mermaid leaves line breaks unclosed, which an SVG image cannot hold.
  const image = svg.replaceAll('<br>', '<br/>')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(image)}`
}

/** The diagram, or what stands in for it while it is drawn. */
const MermaidBody = ({
  source,
  title,
}: {
  readonly source: string
  readonly title: string
}) => {
  const id = `mermaid${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [drawing, setDrawing] = useState<Drawing>({ state: 'drawing' })
  useEffect(() => {
    let current = true
    draw(id, source).then(
      (src) => current && setDrawing({ state: 'ready', src }),
      () => current && setDrawing({ state: 'failed' }),
    )
    return () => {
      current = false
    }
  }, [id, source])

  if (drawing.state === 'drawing')
    return (
      <div className="p-6 text-sm text-slate-500">Rendering diagram...</div>
    )
  if (drawing.state === 'failed')
    return (
      <pre className="!rounded-none overflow-auto">
        <code>{source}</code>
      </pre>
    )
  return (
    <div className="overflow-auto p-4">
      <ImageZoom
        alt={title}
        className="mx-auto h-auto max-w-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        src={drawing.src}
        zoomInProps={{ alt: title, className: 'bg-white' }}
      />
    </div>
  )
}

/** A framed diagram. */
export const Mermaid = ({
  source,
  title = 'Relationship diagram',
}: {
  readonly source: string
  readonly title: string | undefined
}) => (
  <figure className="my-8 overflow-hidden rounded-lg border border-slate-200 bg-white">
    <figcaption className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
      <span>{title}</span>
      <code className="rounded bg-white px-2 py-1 font-mono text-xs text-slate-500">
        mermaid
      </code>
    </figcaption>
    <MermaidBody source={source} title={title} />
  </figure>
)
