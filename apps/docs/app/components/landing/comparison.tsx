/**
 * Section 04, the comparison: what a developer usually does with separate
 * generators next to what the Specemit CLI does, as a table from `md` and as
 * stacked cards below it. Claims restate the CLI README.
 */
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@specemit/ui'

import { SectionMarker } from './section-marker'

type ComparisonRow = {
  feature: string
  oldWay: string
  productionWay: string
}

const comparisonRows = [
  {
    feature: 'Inputs',
    oldWay: 'One tool per spec format, often OpenAPI 3 only',
    productionWay:
      'Swagger 2.0, OpenAPI 3.0 and 3.1, and Postman v2.x, from a file, a URL or stdin',
  },
  {
    feature: 'Outputs',
    oldWay:
      'A separate generator for the SDK, the docs, the reference and the collection',
    productionWay:
      'SDK, docs, Scalar, Postman and MCP from one validated document, in one run',
  },
  {
    feature: 'Ownership',
    oldWay: 'Generated files with no record of where they came from',
    productionWay:
      'One folder you commit, with a manifest of the source hash, API version, CLI version and every file',
  },
  {
    feature: 'Re-runs',
    oldWay: 'Regenerate everything and diff by hand',
    productionWay:
      'Identical bytes for the same spec; only files Specemit wrote are replaced, and stray files stop the run',
  },
  {
    feature: 'Automation',
    oldWay: 'Interactive tools that need a person at the keyboard',
    productionWay:
      'A config file for unattended runs, JSON output on request and documented exit codes',
  },
  {
    feature: 'MCP',
    oldWay: 'Write an MCP server by hand after the SDK exists',
    productionWay:
      'A standalone MCP server project, or serve the same tools locally to try them first',
  },
] satisfies readonly ComparisonRow[]

export const ComparisonSection = () => (
  <section
    className="grid scroll-mt-24 gap-6 border-b border-border px-5 py-12 md:scroll-mt-24 md:px-8 md:py-16"
    id="comparison"
    aria-labelledby="landing-comparison-title"
  >
    <div className="grid gap-4 md:grid-cols-[minmax(0,0.58fr)_minmax(280px,0.42fr)]">
      <div className="grid max-w-3xl gap-3">
        <SectionMarker>04 / 05 / Comparison</SectionMarker>
        <h2
          className="text-3xl font-bold leading-tight text-foreground md:text-4xl"
          id="landing-comparison-title"
        >
          What changes when generation is one command
        </h2>
      </div>
      <p className="text-base leading-7 text-muted-foreground">
        Specemit replaces a handful of single-purpose generators with one CLI
        whose output you can review, version and regenerate.
      </p>
    </div>
    <div
      className="hidden overflow-hidden border border-border bg-background md:block"
      role="region"
      aria-label="Comparison"
    >
      <Table className="table-fixed [&_td]:whitespace-normal [&_td]:align-top [&_th]:whitespace-normal [&_th]:align-top">
        <TableHeader>
          <TableRow className="bg-muted hover:bg-muted">
            <TableHead className="w-[16%] px-4 py-3">Feature</TableHead>
            <TableHead className="w-[36%] px-4 py-3">Usually</TableHead>
            <TableHead className="px-4 py-3">With Specemit</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {comparisonRows.map((row) => (
            <TableRow className="hover:bg-muted" key={row.feature}>
              <TableHead
                className="w-[16%] px-4 py-4 font-semibold text-foreground"
                scope="row"
              >
                {row.feature}
              </TableHead>
              <TableCell className="px-4 py-4 leading-6 text-muted-foreground">
                {row.oldWay}
              </TableCell>
              <TableCell className="px-4 py-4">
                <span className="block max-w-xl border-l-2 border-primary pl-3 leading-6 text-foreground">
                  {row.productionWay}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
    <div className="grid gap-3 md:hidden" role="group" aria-label="Comparison">
      {comparisonRows.map((row) => (
        <article
          className="grid gap-3 border border-border bg-background p-4"
          key={row.feature}
        >
          <h3 className="text-base font-bold leading-6 text-foreground">
            {row.feature}
          </h3>
          <div className="grid gap-1 border border-border bg-muted p-3">
            <span className="text-[11px] font-bold uppercase text-muted-foreground">
              Usually
            </span>
            <span className="break-words text-sm leading-6 text-muted-foreground">
              {row.oldWay}
            </span>
          </div>
          <div className="grid gap-1 border border-input bg-background p-3">
            <span className="text-[11px] font-bold uppercase text-foreground">
              With Specemit
            </span>
            <span className="break-words border-l-2 border-primary pl-3 text-sm leading-6 text-foreground">
              {row.productionWay}
            </span>
          </div>
        </article>
      ))}
    </div>
  </section>
)
