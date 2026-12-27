'use client'

/** Feature bento (`velora-feature-bento`): its connections tile, then tiles with real CLI output. */
import { cn } from '@specemit/ui/lib/utils'
import Image from 'next/image'
import type { CSSProperties, ReactNode } from 'react'
import { cliCommands, commandText } from '../cli-commands'
import type { CliCommand } from '../cli-commands'
import type { OutputLine } from '../cli-output'
import { cliOutput } from '../cli-output'
import { CommandSyntax } from '../command-syntax'
import { CopyButton } from '../copy-button'
import { previewShots } from '../preview-media'
import { OutputLines } from '../output-lines'
import { SpecemitMark } from '../../specemit-mark'
import { Card, CardContent, CardFooter, CardHeader } from '../card'
import { MotionToggle } from '../motion/motion-control'
import { useMotionPaused } from '../motion/motion-boundary'
import { gutter } from '../gutter'
import './styles.css'

const inputs = ['OpenAPI', 'Swagger', 'Postman']
const outputs = ['SDK', 'Docs', 'Scalar', 'Postman', 'MCP']
const spread = (labels: ReadonlyArray<string>, x: number) =>
  labels.map((label, index) => ({
    label,
    x,
    y: 10 + (80 / (labels.length - 1)) * index,
  }))
const connections = [...spread(inputs, 13), ...spread(outputs, 87)]

const Connections = () => (
  <div
    className="velora-bento-connections"
    role="img"
    aria-label="An OpenAPI, Swagger or Postman file goes in. An SDK, docs, a Scalar reference, a Postman collection and an MCP server come out."
  >
    <svg viewBox="0 0 600 200" preserveAspectRatio="none" focusable="false">
      {connections.map(({ label, x, y }, index) => {
        const input = x < 50
        // Drawn the way data flows: from an input to the hub, from the hub to an output.
        const d = input
          ? `M${x * 6} ${y * 2} Q180 ${y * 2} 300 100`
          : `M300 100 Q420 ${y * 2} ${x * 6} ${y * 2}`
        return (
          <g key={`${x}-${label}`}>
            <path d={d} className="velora-bento-beam-base" />
            <path
              d={d}
              pathLength="100"
              className="velora-bento-beam"
              style={{
                animationDelay: `${input ? index * 0.3 : 1 + (index - inputs.length) * 0.3}s`,
              }}
            />
          </g>
        )
      })}
    </svg>
    <div className="velora-bento-hub">
      <SpecemitMark className="!h-6" />
    </div>
    {connections.map(({ label, x, y }) => (
      <span
        key={`${x}-${label}`}
        aria-hidden="true"
        className="absolute whitespace-nowrap -translate-x-1/2 -translate-y-1/2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground sm:text-sm"
        style={{ left: `${x}%`, top: `${y}%` } as CSSProperties}
      >
        {label}
      </span>
    ))}
  </div>
)

type TileProps = {
  title: string
  text: string
  command: CliCommand
  wide?: boolean
  children: ReactNode
}

const Tile = ({ title, text, command, wide, children }: TileProps) => (
  <article className={cn('velora-bento-tile', wide && 'velora-bento-wide')}>
    <Card className="h-full">
      <CardContent>
        <div className="velora-bento-visual relative">{children}</div>
      </CardContent>
      <CardHeader>
        <h3 className="text-base font-medium leading-snug">{title}</h3>
        <p className="text-sm leading-6 text-muted-foreground">{text}</p>
      </CardHeader>
      <CardFooter className="flex-nowrap items-center justify-between py-3 pr-3">
        <code
          className="min-w-0 font-mono text-[13px] leading-5 [overflow-wrap:anywhere]"
          data-command={command.id}
        >
          <CommandSyntax command={command} />
        </code>
        <CopyButton
          text={commandText(command)}
          label={`Copy ${commandText(command)}`}
        />
      </CardFooter>
    </Card>
  </article>
)

const Printed = ({
  lines,
  label,
}: {
  lines: ReadonlyArray<OutputLine>
  label: string
}) => (
  <div className="min-h-56 rounded-lg bg-muted [&>pre]:px-2.5 [&>pre]:text-xs [&>pre]:leading-[22px]">
    <OutputLines lines={lines} label={label} />
  </div>
)

const Shot = ({ id }: { id: string }) => {
  const shot = previewShots.find((entry) => entry.id === id)
  return shot ? (
    <>
      {(['light', 'dark'] as const).map((theme) => (
        <Image
          key={theme}
          src={shot.src[theme]}
          alt={shot.alt}
          width={shot.width}
          height={shot.height}
          sizes="(max-width: 1024px) 100vw, 820px"
          className={`h-56 w-full rounded-lg border border-border object-cover object-top ${theme === 'light' ? 'block dark:hidden' : 'hidden dark:block'}`}
          draggable={false}
        />
      ))}
    </>
  ) : null
}

export const Bento = () => {
  const paused = useMotionPaused()
  return (
    <section
      data-paused={paused}
      id="outputs"
      aria-labelledby="outputs-title"
      className={`velora-bento-features scroll-mt-16 ${gutter}`}
    >
      <div className="velora-bento-heading">
        <h2 id="outputs-title" className="velora-bento-title">
          One spec in, five outputs out
        </h2>
        <p className="velora-bento-description">
          Everything lands in one folder you own and commit.
        </p>
      </div>
      <div className="velora-bento-grid">
        <Tile
          wide
          title="Generate everything at once"
          text="Name the outputs you want. Each one gets its own folder."
          command={cliCommands.generate}
        >
          <Connections />
          <MotionToggle className="absolute bottom-0 left-1/2 -translate-x-1/2 sm:bottom-auto sm:left-auto sm:right-2 sm:top-2 sm:translate-x-0" />
        </Tile>
        <Tile
          title="See changes before you write"
          text="A dry run lists exactly which files would change."
          command={cliCommands.generateDryRun}
        >
          <Printed lines={cliOutput.dryRun} label="Output of a dry run" />
        </Tile>
        <Tile
          title="Let an agent call your API"
          text="Serve your operations as MCP tools, read-only if you like."
          command={cliCommands.mcpServe}
        >
          <Printed lines={cliOutput.mcpServe} label="Output of mcp serve" />
        </Tile>
        <Tile
          wide
          title="Preview it all in one local site"
          text="Docs, SDK, API reference, Scalar, MCP and Postman, side by side."
          command={cliCommands.preview}
        >
          <Shot id="api-reference" />
        </Tile>
      </div>
    </section>
  )
}
