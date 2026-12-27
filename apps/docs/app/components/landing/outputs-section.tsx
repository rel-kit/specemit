/**
 * Section 01, the outputs: one row per target (SDK, docs, Scalar, Postman,
 * MCP) with what it writes, the folder it writes to, the command that writes
 * it and the options worth knowing. Every command and option comes from
 * `cli-commands.ts`, which a spec checks against the real CLI.
 */
import { cliCommands, outputCards } from './cli-commands'
import { CommandLine } from './command-line'
import { SectionMarker } from './section-marker'

export const OutputsSection = () => (
  <section
    className="grid scroll-mt-24 gap-7 border-b border-border px-5 py-12 md:px-8 md:py-16"
    id="outputs"
    aria-labelledby="landing-outputs-title"
  >
    <div className="grid gap-4 md:grid-cols-[minmax(0,0.55fr)_minmax(280px,0.45fr)] md:items-end">
      <div className="grid max-w-3xl gap-3">
        <SectionMarker>01 / 05 / Outputs</SectionMarker>
        <h2
          className="text-3xl font-bold leading-tight text-foreground md:text-4xl"
          id="landing-outputs-title"
        >
          Five outputs, one command each
        </h2>
      </div>
      <p className="text-base leading-7 text-muted-foreground">
        Each target writes its own folder inside the output folder (
        <code className="font-mono text-sm text-foreground">./specemit</code> by
        default) and records its files in the manifest. Run one, or several at
        once with{' '}
        <code className="font-mono text-sm text-foreground">generate</code>.
      </p>
    </div>

    <ol
      className="grid border border-border bg-background"
      aria-label="Outputs"
    >
      {outputCards.map((card, index) => (
        <li
          key={card.target}
          className="grid gap-4 border-b border-border p-5 last:border-b-0 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-8"
          data-output={card.target}
        >
          <div className="grid content-start gap-2">
            <p className="flex items-center gap-3 text-[11px] font-bold uppercase text-primary">
              <span>0{index + 1}</span>
              <span className="font-mono normal-case text-muted-foreground">
                {card.folder}
              </span>
            </p>
            <h3 className="text-xl font-bold leading-tight text-foreground">
              {card.title}
            </h3>
            <p className="text-sm leading-6 text-muted-foreground">
              {card.summary}
            </p>
          </div>
          <div className="grid content-start gap-3">
            <CommandLine command={cliCommands[card.target]} />
            <ul
              className="grid gap-1 font-mono text-xs leading-5 text-muted-foreground"
              aria-label={`${card.title} options`}
            >
              {card.options.map((option) => (
                <li key={option.flag} className="[overflow-wrap:anywhere]">
                  <span className="text-foreground">{option.flag}</span>
                  {option.value ? ` ${option.value}` : null}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  </section>
)
