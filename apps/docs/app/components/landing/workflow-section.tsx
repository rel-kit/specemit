/**
 * Section 02, the workflow in three steps: generate (one `generate` run for
 * every target), preview (`specemit preview`), and own it (commit the output
 * folder; the manifest makes re-runs reviewable). Commands come from
 * `cli-commands.ts`; the folder listing mirrors what `generate` writes.
 */
import type { ReactNode } from 'react'
import { cliCommands } from './cli-commands'
import { CommandLine } from './command-line'
import { SectionMarker } from './section-marker'

type WorkflowStep = {
  title: string
  text: string
  detail: ReactNode
}

/** The folders and manifest one `generate` run writes, as a tree. */
const outputTree = [
  ['├─ ', 'specemit.manifest.json'],
  ['├─ ', 'sdk/'],
  ['├─ ', 'docs/'],
  ['├─ ', 'scalar/'],
  ['├─ ', 'postman/'],
  ['└─ ', 'mcp/'],
] as const

const OutputTree = () => (
  <ul
    aria-label="The output folder"
    className="border border-border bg-muted px-3 py-2.5 font-mono text-[13px] leading-5 text-foreground"
  >
    <li>specemit/</li>
    {outputTree.map(([branch, name]) => (
      <li key={name}>
        <span aria-hidden="true" className="text-muted-foreground">
          {branch}
        </span>
        {name}
      </li>
    ))}
  </ul>
)

const steps: ReadonlyArray<WorkflowStep> = [
  {
    title: 'Generate',
    text: 'Point Specemit at a file, a URL or stdin. It validates the spec once and writes every target you choose in one step.',
    detail: <CommandLine command={cliCommands.generate} />,
  },
  {
    title: 'Preview',
    text: 'Open one local site with Docs, API Reference, SDK, Scalar, MCP and Postman views. It only reads the output folder.',
    detail: <CommandLine command={cliCommands.preview} />,
  },
  {
    title: 'Own it',
    text: 'Commit the folder and version it like the rest of your code. The manifest lists every file and hash, so the same spec regenerates the same bytes.',
    detail: <OutputTree />,
  },
]

export const WorkflowSection = () => (
  <section
    className="grid scroll-mt-24 gap-7 border-b border-border px-5 py-12 md:px-8 md:py-16"
    id="workflow"
    aria-labelledby="landing-workflow-title"
  >
    <div className="grid gap-4 md:grid-cols-[minmax(0,0.55fr)_minmax(280px,0.45fr)] md:items-end">
      <div className="grid max-w-3xl gap-3">
        <SectionMarker>02 / 05 / Workflow</SectionMarker>
        <h2
          className="text-3xl font-bold leading-tight text-foreground md:text-4xl"
          id="landing-workflow-title"
        >
          Generate, preview, then own it
        </h2>
      </div>
      <p className="text-base leading-7 text-muted-foreground">
        The output is a plain folder in your repository. Review it in a pull
        request like any other change, and regenerate when the spec changes.
      </p>
    </div>
    <ol className="grid border border-border bg-background md:grid-cols-3">
      {steps.map((step, index) => (
        <li
          key={step.title}
          className="grid content-start gap-3 border-b border-border p-5 last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0"
        >
          <span className="flex size-8 items-center justify-center border border-primary bg-primary font-mono text-xs font-bold text-primary-foreground">
            0{index + 1}
          </span>
          <h3 className="text-lg font-bold text-foreground">{step.title}</h3>
          <p className="text-sm leading-6 text-muted-foreground">{step.text}</p>
          <div className="mt-1">{step.detail}</div>
        </li>
      ))}
    </ol>
  </section>
)
