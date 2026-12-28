/** The "Copy Markdown" button of a documentation page. */
import { Button } from '@specemit/ui/components/button'
import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { copyText } from './copy-text'

/** Copies the page's source and confirms it for a moment. */
export const CopyMarkdownButton = ({
  markdown,
}: {
  readonly markdown: string
}) => {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])
  const Icon = copied ? Check : Copy

  return (
    <Button
      className="inline-flex min-h-9 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-[13px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
      onClick={() => void copyText(markdown).then(setCopied)}
      type="button"
      variant="secondary"
    >
      <Icon aria-hidden="true" size={15} />
      {copied ? 'Copied' : 'Copy Markdown'}
    </Button>
  )
}
