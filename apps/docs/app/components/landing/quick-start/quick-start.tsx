/** Release Timeline (`velora-release-timeline`) as the four quick-start steps. */
import type { ReactNode } from 'react'
import type { CliCommand } from '../cli-commands'
import { cliCommands, commandText } from '../cli-commands'
import type { OutputLine } from '../cli-output'
import { cliOutput } from '../cli-output'
import { CommandSyntax } from '../command-syntax'
import { CopyButton } from '../copy-button'
import { OutputLines } from '../output-lines'
import { Card } from '../card'
import { gutter } from '../gutter'
import { Rail } from './rail'
import './styles.css'

type Step = {
  title: string
  text: ReactNode
  command: CliCommand
  output?: ReadonlyArray<OutputLine>
}

const steps: ReadonlyArray<Step> = [
  {
    title: 'Check your spec',
    text: 'Pass a file, a URL or stdin. Nothing is written in this step.',
    command: cliCommands.inspect,
    output: cliOutput.inspect,
  },
  {
    title: 'Generate the outputs',
    text: 'Each output gets its own folder, and a manifest records every file.',
    command: cliCommands.generate,
    output: cliOutput.generate,
  },
  {
    title: 'Preview them locally',
    text: 'One local site for everything. The install flag adds Blume, which builds it, the first time.',
    command: cliCommands.previewInstall,
  },
  {
    title: 'Commit, then re-run',
    text: 'Save your answers to a config file once. When the API changes, generate again and commit the diff.',
    command: cliCommands.init,
  },
]

export const QuickStart = () => (
  <section
    id="quick-start"
    aria-labelledby="quick-start-title"
    className={`velora-release-timeline scroll-mt-16 ${gutter}`}
  >
    <div className="velora-release-inner">
      <header className="velora-release-heading">
        <h2 id="quick-start-title">Quick start</h2>
        <p className="velora-release-lead">
          Four commands, from your spec to a commit. The output is from real
          runs on the Swagger Petstore spec.
        </p>
      </header>
      <Rail>
        {steps.map((step, index) => (
          <li key={step.title} className="velora-release-entry">
            <article>
              <header className="velora-release-meta">
                <span data-step>Step {index + 1}</span>
              </header>
              <h3>{step.title}</h3>
              <p className="max-w-prose leading-7 text-muted-foreground">
                {step.text}
              </p>
              <Card className="gap-0 pt-0">
                <div className="flex items-start gap-3 py-2 pl-4 pr-2">
                  <code
                    className="min-w-0 flex-1 py-1.5 font-mono text-[13px] font-medium leading-6 [overflow-wrap:anywhere]"
                    data-command={step.command.id}
                  >
                    <span
                      aria-hidden="true"
                      className="select-none text-muted-foreground"
                    >
                      ${' '}
                    </span>
                    <CommandSyntax command={step.command} />
                  </code>
                  <CopyButton
                    text={commandText(step.command)}
                    label={`Copy ${commandText(step.command)}`}
                  />
                </div>
                {step.output ? (
                  <div className="border-t border-border bg-muted/50">
                    <OutputLines
                      lines={step.output}
                      label={`Output of ${commandText(step.command)}`}
                    />
                  </div>
                ) : null}
              </Card>
            </article>
          </li>
        ))}
      </Rail>
    </div>
  </section>
)
