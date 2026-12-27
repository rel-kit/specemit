'use client'

/** Install Command Hero (`velora-hero-grid`) with Specemit's copy, actions and recorded session. */
import { cn } from '@specemit/ui/lib/utils'
import { ArrowRight } from 'lucide-react'
import { AgentPromptButton } from '../agent-prompt-button'
import { cliCommands, commandText } from '../cli-commands'
import { cliSession } from '../cli-session'
import { CopyButton } from '../copy-button'
import { siteHeadline } from '../../../site-copy'
import { SpecemitMark } from '../../specemit-mark'
import { Card, CardContent, CardFooter } from '../card'
import { gutter } from '../gutter'
import { MotionToggle } from '../motion/motion-control'
import { RotatingWord } from './rotating-word'
import './styles.css'

const start = commandText(cliCommands.start)
/** The three questions of the recorded session, and how it ends. */
const answers = cliSession.flatMap((item) =>
  item.kind === 'step' && item.answer?.match(/^(\.\/|sdk,)/)
    ? [`${item.text} ${item.answer}`]
    : [],
)
const lines = [...answers, 'Done.']

export const Hero = () => {
  return (
    <section
      aria-labelledby="hero-title"
      className={cn('velora-grid-hero !pt-20', gutter)}
    >
      <MotionToggle className="absolute right-3 top-3" />
      <div className="velora-grid-copy-content">
        <p className="velora-grid-eyebrow">
          <SpecemitMark className="h-4" />
          Open source command-line tool
        </p>
        <h1 id="hero-title" className="velora-grid-title">
          {siteHeadline} <RotatingWord />
        </h1>
        <p className="velora-grid-description">
          One command writes everything into your repository. No account,
          nothing uploaded.
        </p>
        <div className="velora-grid-actions">
          <a
            href="#quick-start"
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-foreground px-5 text-base font-bold text-background transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Quick start
            <ArrowRight aria-hidden="true" className="size-4" />
          </a>
          <AgentPromptButton />
        </div>
      </div>
      <figure className="velora-grid-session">
        <Card>
          <CardContent>
            <div className="velora-grid-transcript font-mono">
              <pre className="velora-grid-command text-base font-medium">
                <code data-command="start">
                  <span aria-hidden="true">$ </span>
                  {start}
                </code>
              </pre>
              <ul className="velora-grid-session-lines">
                {lines.map((line, index) => (
                  <li
                    key={line}
                    className={cn(
                      index === lines.length - 1 && 'text-foreground',
                    )}
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
          <CardFooter>
            <CopyButton text={start} label={`Copy ${start}`} />
            <span className="text-sm text-muted-foreground">
              Needs Node.js 22.19+ or Bun 1.3.10+
            </span>
          </CardFooter>
        </Card>
      </figure>
    </section>
  )
}
