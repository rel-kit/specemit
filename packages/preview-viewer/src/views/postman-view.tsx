/** The Postman view: download the collection, import it, and look through its requests. */
import { DownloadList } from '../download-list'
import { MethodBadge } from '../method-badge'
import { CollectionCard } from '../postman/collection-card'
import type {
  DownloadFile,
  PostmanData,
  PostmanRequest,
} from '../preview-data.types'
import { ViewPage } from './view-page'

/** One request, opening to its URL, body and saved responses. */
const RequestRow = ({ request }: { readonly request: PostmanRequest }) => (
  <details className="group p-3">
    <summary className="cursor-pointer list-none rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950">
      <span className="flex flex-wrap items-center gap-2">
        <MethodBadge method={request.method} />
        <span className="font-medium">{request.name}</span>
        <span className="text-xs text-slate-500">{request.folder}</span>
      </span>
    </summary>
    <code className="mt-3 block !p-2 text-xs">{request.url}</code>
    <pre className="mt-3 max-h-96 overflow-auto rounded bg-slate-100 p-3 text-xs leading-5">
      {JSON.stringify(request.detail, null, 2)}
    </pre>
  </details>
)

/** The Postman view; also lists the OpenAPI files when they were generated. */
export const PostmanView = ({
  openapi,
  postman,
}: {
  readonly openapi: ReadonlyArray<DownloadFile>
  readonly postman: PostmanData
}) => {
  const folders = new Set(postman.requests.map(({ folder }) => folder)).size
  return (
    <ViewPage
      intro="A Postman collection with one request for every operation of this API."
      label="Postman"
      title={postman.name}
    >
      <CollectionCard folders={folders} postman={postman} />
      <h2>Import into Postman</h2>
      <ol>
        <li>Download the collection.</li>
        <li>
          In Postman, choose <strong>Import</strong> and drop the file in.
        </li>
        <li>
          Set the <code>baseUrl</code> collection variable to your API server.
        </li>
      </ol>
      <h2 className="mb-5">Requests</h2>
      <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
        {postman.requests.map((request) => (
          <RequestRow key={request.id} request={request} />
        ))}
      </div>
      {openapi.length > 0 ? (
        <>
          <h2 className="mb-5">OpenAPI document</h2>
          <DownloadList files={openapi} />
        </>
      ) : null}
    </ViewPage>
  )
}
