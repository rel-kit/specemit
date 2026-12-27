/** The agents section: one prompt to paste, in the hub's card and headings. */
import { agentPrompt } from './agent-prompt'
import { AgentPromptButton } from './agent-prompt-button'
import { Card, CardContent, CardFooter } from './card'
import { CommandText } from './command-text'
import { gutter } from './gutter'

export const Agents = () => (
  <section
    id="agents"
    aria-labelledby="agents-title"
    className={`velora-bento-features scroll-mt-16 ${gutter}`}
  >
    <div className="velora-bento-heading">
      <h2 id="agents-title" className="velora-bento-title">
        Or hand it to your agent
      </h2>
      <p className="velora-bento-description">
        Paste one prompt. The agent gets JSON back and an exit code it can act
        on.
      </p>
    </div>
    <div className="mt-14">
      <Card>
        <CardContent>
          <pre className="whitespace-pre-wrap font-mono text-[13px] leading-6 [overflow-wrap:anywhere]">
            <CommandText text={agentPrompt} />
          </pre>
        </CardContent>
        <CardFooter>
          <AgentPromptButton />
          <span className="text-sm text-muted-foreground">
            For Claude Code, Codex, Cursor and similar
          </span>
        </CardFooter>
      </Card>
    </div>
  </section>
)
