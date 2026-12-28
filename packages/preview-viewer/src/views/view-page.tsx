/** The shared frame of the MCP, Postman and OpenAPI views: a scrolling column with a title. */
import type { ReactNode } from 'react'
import { articleStyles } from '../docs/docs-page'

/** A titled view page. */
export const ViewPage = ({
  children,
  intro,
  label,
  title,
}: {
  readonly children: ReactNode
  readonly intro: string
  /** Small label above the title. */
  readonly label: string
  readonly title: string
}) => (
  <section
    aria-label={label}
    className="min-h-0 flex-1 overflow-auto bg-white px-5 py-8 md:px-8 md:py-12"
  >
    <div
      className={`mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] ${articleStyles}`}
    >
      <p className="mb-3 text-xs font-semibold uppercase text-slate-500">
        {label}
      </p>
      <h1 className="!mb-3 [overflow-wrap:anywhere]">{title}</h1>
      <p className="max-w-3xl text-lg !leading-8 text-slate-600">{intro}</p>
      {children}
    </div>
  </section>
)
