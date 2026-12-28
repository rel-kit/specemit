/** The line beside "On this page", with the current heading's part drawn dark. */
import type { TocPath } from './toc-path'

/** The line and its marker; decorative, so hidden from screen readers. */
export const TocLine = ({
  activeId,
  path,
}: {
  readonly activeId: string | null
  readonly path: TocPath
}) => {
  const active = path.segments.find(({ id }) => id === activeId)
  const { d, height, width } = path
  const frame = {
    height,
    viewBox: `0 0 ${width} ${height}`,
    width,
    xmlns: 'http://www.w3.org/2000/svg',
  }
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0"
      style={{ height, width }}
    >
      <svg className="absolute left-0 top-0 overflow-visible" {...frame}>
        <path className="stroke-slate-200" d={d} fill="none" strokeWidth="1" />
      </svg>
      {active ? (
        <>
          <svg
            className="absolute left-0 top-0 overflow-visible transition-[clip-path] duration-300 ease-out motion-reduce:transition-none"
            style={{
              clipPath: `polygon(0 ${active.top}px, 100% ${active.top}px, 100% ${active.bottom}px, 0 ${active.bottom}px)`,
            }}
            {...frame}
          >
            <path
              className="stroke-slate-950"
              d={d}
              fill="none"
              strokeWidth="1"
            />
          </svg>
          <span
            className="absolute left-0 top-0 size-1 rounded-full bg-slate-950 transition-[offset-distance] duration-300 ease-out motion-reduce:transition-none"
            style={{
              offsetAnchor: 'center',
              offsetDistance: `${active.lineEnd}px`,
              offsetPath: `path("${d}")`,
            }}
          />
        </>
      ) : null}
    </div>
  )
}
