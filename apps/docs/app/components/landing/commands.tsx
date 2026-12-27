/** The command reference: every command with what it does, in the hub's card and headings. */
import { Card } from './card'
import { cliCommands, commandReference, commandText } from './cli-commands'
import { CommandSyntax } from './command-syntax'
import { CopyButton } from './copy-button'
import { gutter } from './gutter'

export const Commands = () => (
  <section
    id="commands"
    aria-labelledby="commands-title"
    className={`velora-bento-features scroll-mt-16 ${gutter}`}
  >
    <div className="velora-bento-heading">
      <h2 id="commands-title" className="velora-bento-title">
        Every command
      </h2>
      <p className="velora-bento-description">
        Add <code className="font-mono text-[0.9em]">--help</code> to any of
        them for its options.
      </p>
    </div>
    <div className="mt-14 grid gap-10">
      {commandReference.map((group) => (
        <div key={group.title} className="grid gap-4">
          <h3 className="text-lg font-medium">{group.title}</h3>
          <Card className="gap-0 pt-0">
            <ul>
              {group.entries.map((entry) => {
                const text = commandText(cliCommands[entry.id])
                return (
                  <li
                    key={entry.id}
                    className="flex items-center gap-4 border-b border-border py-3 pl-4 pr-3 last:border-b-0"
                  >
                    <div className="grid min-w-0 flex-1 gap-1">
                      <code
                        className="font-mono text-[13px] font-medium leading-6 [overflow-wrap:anywhere]"
                        data-command={entry.id}
                      >
                        <CommandSyntax command={cliCommands[entry.id]} />
                      </code>
                      <p className="leading-6 text-muted-foreground">
                        {entry.summary}
                      </p>
                    </div>
                    <CopyButton text={text} label={`Copy ${text}`} />
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>
      ))}
    </div>
  </section>
)
