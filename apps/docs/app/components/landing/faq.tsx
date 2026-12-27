/**
 * Section 05, the FAQ for the CLI: inputs, CI, re-runs, runtimes, the
 * preview's Blume dependency, Postman updates and serving MCP tools. Answers
 * restate the CLI README. A command an answer names is looked up in
 * `cli-commands.ts` (so the command spec covers it) and rendered as code.
 */
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@specemit/ui'

import type { CliCommandId } from './cli-commands'
import { cliCommands, commandText } from './cli-commands'
import { SectionMarker } from './section-marker'

/** Plain text, or a command from the typed list rendered as code. */
type AnswerPart = string | { command: CliCommandId }

type FaqItem = {
  question: string
  answer: ReadonlyArray<AnswerPart>
}

const faqItems: ReadonlyArray<FaqItem> = [
  {
    question: 'Which specifications can it read?',
    answer: [
      'Swagger 2.0, OpenAPI 3.0 and 3.1, and Postman v2.x collections, as JSON or YAML, from a file path, an http(s) URL or stdin. Specemit validates the document once, upgrades it to OpenAPI 3.1 and resolves external $refs before generating.',
    ],
  },
  {
    question: 'Can I run it in CI?',
    answer: [
      'Yes. Commit a specemit.config.ts and run ',
      { command: 'generateFromConfig' },
      '. It never prompts when CI is set or stdin is not a terminal; a missing answer fails with exit code 2 and names the flag to pass.',
    ],
  },
  {
    question: 'What happens when I run it again?',
    answer: [
      'Specemit replaces only the files its manifest lists and deletes the ones a target no longer produces. If a target folder holds a file it did not write, it stops before writing anything. The same spec gives the same bytes, so an unchanged API shows no diff.',
    ],
  },
  {
    question: 'Does it need Node.js or Bun?',
    answer: [
      'Either: Node.js 22.19 or newer, or Bun 1.3.10 or newer. Run it with npx or bunx, or add it as a dev dependency.',
    ],
  },
  {
    question: 'What does the preview need?',
    answer: [
      'The preview site is built with Blume, an optional dev dependency Specemit never installs on its own. Without it, ',
      { command: 'preview' },
      ' prints the install command for your package manager and changes nothing.',
    ],
  },
  {
    question: 'Can it update a Postman collection I already have?',
    answer: [
      'Yes. ',
      { command: 'postmanSync' },
      ' updates the collection in place, keeps its scripts and custom content, and lists the added, changed and removed requests.',
    ],
  },
  {
    question: 'Can I try the MCP tools without generating a project?',
    answer: [
      { command: 'mcpServe' },
      ' serves the same tools over HTTP on 127.0.0.1 until you press Ctrl+C, then frees the port.',
    ],
  },
]

/**
 * Render one answer.
 * @param parts - Text and command references, in reading order.
 * @returns The paragraph's children.
 */
const renderAnswer = (parts: ReadonlyArray<AnswerPart>) =>
  parts.map((part, index) =>
    typeof part === 'string' ? (
      part
    ) : (
      <code
        key={index}
        className="font-mono text-[13px] text-foreground [overflow-wrap:anywhere]"
        data-command={part.command}
      >
        {commandText(cliCommands[part.command])}
      </code>
    ),
  )

export const FaqSection = () => (
  <section
    className="grid scroll-mt-24 gap-6 px-5 py-12 md:px-8 md:py-16"
    id="faq"
    aria-labelledby="landing-faq-title"
  >
    <div className="grid max-w-3xl gap-3">
      <SectionMarker>05 / 05 / FAQ</SectionMarker>
      <h2
        className="text-3xl font-bold leading-tight text-foreground md:text-4xl"
        id="landing-faq-title"
      >
        Questions before the first run
      </h2>
    </div>
    <Accordion
      className="border border-border bg-background px-4"
      type="single"
      collapsible
    >
      {faqItems.map((item) => (
        <AccordionItem key={item.question} value={item.question}>
          <AccordionTrigger>{item.question}</AccordionTrigger>
          <AccordionContent>
            <p className="leading-6">{renderAnswer(item.answer)}</p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  </section>
)
