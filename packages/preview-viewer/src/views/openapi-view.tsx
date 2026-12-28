/** The OpenAPI view, shown when the output has OpenAPI files but no Postman collection. */
import { useEffect, useState } from 'react'
import { DownloadList } from '../download-list'
import type { DownloadFile } from '../preview-data.types'
import { ViewPage } from './view-page'

/**
 * Load a file's text; a failed load shows nothing beyond the download links.
 * @param href - Address of the file, if there is one.
 * @returns The text, or `undefined` until it is loaded.
 */
const useFileText = (href: string | undefined): string | undefined => {
  const [text, setText] = useState<string>()
  useEffect(() => {
    if (!href) return
    const request = new AbortController()
    fetch(href, { signal: request.signal })
      .then((response) => (response.ok ? response.text() : undefined))
      .then(setText, () => undefined)
    return () => request.abort()
  }, [href])
  return text
}

/** The normalized document and its downloads. */
export const OpenApiView = ({
  files,
  title,
}: {
  readonly files: ReadonlyArray<DownloadFile>
  readonly title: string
}) => {
  const text = useFileText(files[0]?.href)
  return (
    <ViewPage
      intro="The normalized OpenAPI document every other output is generated from."
      label="OpenAPI"
      title={title}
    >
      <h2 className="mb-5">Downloads</h2>
      <DownloadList files={files} />
      {text ? (
        <>
          <h2 className="mb-5">{files[0]?.name}</h2>
          <pre className="max-h-[70vh] overflow-auto rounded-md border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-5">
            {text}
          </pre>
        </>
      ) : null}
    </ViewPage>
  )
}
