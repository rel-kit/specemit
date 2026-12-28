/** A highlighted code block with a titled header and a copy button. */
import {
  CodeBlock,
  CodeBlockCopyButton,
  CodeBlockFilename,
  CodeBlockHeader,
  CodeBlockTitle,
} from '@specemit/ui/components/ai-elements/code-block'
import { cn } from '@specemit/ui/lib/utils'
import { fenceGrammar, fenceIcon, fenceTitle } from './code-fence'

/** Code as documentation pages and the MCP guide show it. */
export const CodePanel = ({
  className,
  code,
  language,
  title,
}: {
  readonly className?: string
  readonly code: string
  readonly language: string | undefined
  readonly title: string | undefined
}) => (
  <CodeBlock
    className={cn(
      'my-6 overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-950 shadow-none [&_.fd-scroll-container]:bg-white [&_pre]:!bg-white [&_pre]:!text-slate-950',
      className,
    )}
    code={code}
    language={fenceGrammar(language)}
  >
    <CodeBlockHeader className="border-b border-slate-200 bg-slate-50 text-slate-600">
      <CodeBlockTitle>
        <span
          aria-hidden="true"
          className="inline-flex size-6 shrink-0 items-center justify-center rounded border border-slate-200 bg-white font-mono text-[10px] font-bold text-slate-600"
        >
          {fenceIcon(language)}
        </span>
        <CodeBlockFilename>{title ?? fenceTitle(language)}</CodeBlockFilename>
      </CodeBlockTitle>
      <CodeBlockCopyButton className="size-8 text-slate-500 hover:bg-slate-100 hover:text-slate-950" />
    </CodeBlockHeader>
  </CodeBlock>
)
