/**
 * The strip under the hero: four facts a developer checks before trying a
 * CLI (what it reads, what it writes, where it runs, what a re-run does), as a
 * description list. Every value restates the CLI README; nothing links, so the
 * strip adds no tab stops.
 */

type Fact = {
  label: string
  value: string
  description: string
}

const facts: ReadonlyArray<Fact> = [
  {
    label: 'Reads',
    value: 'OpenAPI 3.x',
    description:
      'Also Swagger 2.0 and Postman v2.x collections, as JSON or YAML, from a file, a URL or stdin.',
  },
  {
    label: 'Writes',
    value: '5 outputs',
    description:
      'SDK, docs, Scalar, Postman and MCP, each in its own folder, plus a manifest.',
  },
  {
    label: 'Runs on',
    value: 'Node or Bun',
    description:
      'Node.js 22.19 or newer, or Bun 1.3.10 or newer, locally or in CI.',
  },
  {
    label: 'Re-runs',
    value: 'Same bytes',
    description:
      'The same spec gives identical files. Only files Specemit wrote are replaced.',
  },
]

export const FactsStrip = () => (
  <section
    aria-label="At a glance"
    className="border-y border-border bg-background"
  >
    <dl className="grid sm:grid-cols-2 lg:grid-cols-4">
      {facts.map((fact) => (
        <div
          key={fact.label}
          className="grid content-start gap-2 border-b border-border p-5 last:border-b-0 sm:[&:nth-child(odd)]:border-r lg:border-b-0 lg:border-r lg:last:border-r-0 sm:[&:nth-last-child(-n+2)]:border-b-0"
        >
          <dt className="text-[11px] font-bold uppercase text-muted-foreground">
            {fact.label}
          </dt>
          <dd className="text-2xl font-bold text-foreground">{fact.value}</dd>
          <dd className="text-sm leading-6 text-muted-foreground">
            {fact.description}
          </dd>
        </div>
      ))}
    </dl>
  </section>
)
