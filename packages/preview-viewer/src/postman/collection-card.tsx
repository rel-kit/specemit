/** The top of the Postman view: the collection, its size and the download button. */
import { Download } from 'lucide-react'
import type { PostmanData } from '../preview-data.types'
import { PostmanFolderIcon } from './postman-folder-icon'

/** The collection download. */
export const CollectionCard = ({
  folders,
  postman,
}: {
  readonly folders: number
  readonly postman: PostmanData
}) => (
  <section
    aria-label="Download the collection"
    className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-lg border border-slate-200 bg-slate-50 p-5"
  >
    <PostmanFolderIcon className="h-14 w-16 shrink-0" />
    <div className="min-w-[min(100%,14rem)] flex-1">
      <p className="font-semibold !leading-6 text-slate-950 [overflow-wrap:anywhere]">
        {postman.file.name}
      </p>
      <p className="text-sm !leading-6 text-slate-600">
        {postman.requests.length} requests in {folders}{' '}
        {folders === 1 ? 'folder' : 'folders'}
      </p>
    </div>
    <a
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-slate-950 px-4 text-sm !text-white !no-underline transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 max-sm:w-full"
      download
      href={postman.file.href}
    >
      <Download aria-hidden="true" size={16} />
      Download collection
    </a>
  </section>
)
