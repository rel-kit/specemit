/** A list of generated files, each a download link. */
import { Download } from 'lucide-react'
import type { DownloadFile } from './preview-data.types'

/** Files offered for download. */
export const DownloadList = ({
  files,
}: {
  readonly files: ReadonlyArray<DownloadFile>
}) => (
  <ul className="!m-0 grid !list-none grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-2 !p-0">
    {files.map((file) => (
      <li key={file.href}>
        <a
          className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2 !font-normal !no-underline transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
          download
          href={file.href}
        >
          <span
            className="min-w-0 truncate font-mono text-xs"
            title={file.name}
          >
            {file.name}
          </span>
          <Download
            aria-hidden="true"
            className="shrink-0 text-slate-400"
            size={14}
          />
        </a>
      </li>
    ))}
  </ul>
)
