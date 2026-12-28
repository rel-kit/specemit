/**
 * The preview: loads `preview-data.json`, which `specemit preview` composes
 * from the output folder, and shows the view the address names. The Scalar
 * frame stays mounted once opened, so switching tabs keeps its state.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Header, viewTabs } from './header'
import type { DocsPage, PreviewData } from './preview-data.types'
import { usePreviewLocation, type ViewId } from './use-location'
import { DocsView } from './views/docs-view'
import { McpView } from './views/mcp-view'
import { OpenApiView } from './views/openapi-view'
import { PostmanView } from './views/postman-view'
import { ReferenceView } from './views/reference-view'
import { ScalarView } from './views/scalar-view'

/** The views of a loaded output. */
const Views = ({
  active,
  data,
  onSelectPage,
  page,
}: {
  readonly active: ViewId | undefined
  readonly data: PreviewData
  readonly onSelectPage: (pageId: string) => void
  readonly page: DocsPage | undefined
}) => {
  const [scalarOpened, setScalarOpened] = useState(false)
  useEffect(() => {
    if (active === 'scalar') setScalarOpened(true)
  }, [active])
  return (
    <>
      {active === 'docs' && data.docs && page ? (
        <DocsView
          apiTitle={data.title}
          docs={data.docs}
          onSelectPage={onSelectPage}
          page={page}
        />
      ) : null}
      {active === 'reference' && data.docs ? (
        <ReferenceView
          onSelectPage={onSelectPage}
          pages={data.docs.pages}
          title={data.title}
        />
      ) : null}
      {data.scalar && scalarOpened ? (
        <div className={active === 'scalar' ? 'flex min-h-0 flex-1' : 'hidden'}>
          <ScalarView src={data.scalar} />
        </div>
      ) : null}
      {active === 'mcp' && data.mcp ? (
        <McpView apiTitle={data.title} mcp={data.mcp} />
      ) : null}
      {active === 'postman' && data.postman ? (
        <PostmanView openapi={data.openapi ?? []} postman={data.postman} />
      ) : null}
      {active === 'postman' && !data.postman && data.openapi ? (
        <OpenApiView files={data.openapi} title={data.title} />
      ) : null}
    </>
  )
}

/** The loaded preview; an address that names nothing here falls back to the first view and page. */
const Preview = ({ data }: { readonly data: PreviewData }) => {
  const { location, openPage, openView } = usePreviewLocation()
  const tabs = viewTabs(data)
  const active = (tabs.find(({ id }) => id === location.view) ?? tabs[0])?.id
  const lastPage = useRef<string>(undefined)
  if (location.pageId) lastPage.current = location.pageId
  const pages = data.docs?.pages ?? []
  const page = pages.find(({ id }) => id === lastPage.current) ?? pages[0]
  const changeView = useCallback(
    (view: ViewId) =>
      view === 'docs' && lastPage.current
        ? openPage(lastPage.current)
        : openView(view),
    [openPage, openView],
  )
  useEffect(() => {
    document.title =
      active === 'docs' && page
        ? `${page.title} · ${data.title}`
        : `${data.title} · Specemit preview`
  }, [active, data.title, page])

  return (
    <main className="flex h-dvh min-h-0 flex-col bg-white text-slate-950">
      <Header active={active} data={data} onViewChange={changeView} />
      <Views active={active} data={data} onSelectPage={openPage} page={page} />
    </main>
  )
}

/** Loading, failure, or the preview. */
export const App = ({
  load,
}: {
  readonly load: () => Promise<PreviewData>
}) => {
  const [data, setData] = useState<PreviewData>()
  const [failure, setFailure] = useState<string>()
  useEffect(() => {
    load().then(setData, (error: Error) => setFailure(error.message))
  }, [load])
  if (data) return <Preview data={data} />
  if (!failure) return null
  return (
    <main className="grid h-dvh place-items-center bg-white p-6 text-slate-950">
      <div className="max-w-xl" role="alert">
        <h1 className="text-xl font-semibold">The preview could not load</h1>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
          {failure}
        </p>
      </div>
    </main>
  )
}
