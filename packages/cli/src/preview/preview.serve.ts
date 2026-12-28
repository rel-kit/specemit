/**
 * Serves a composed site for `specemit preview`. Only the site's own files
 * answer, looked up by path, so no request can reach another file. Loading the
 * page asks for `preview-data.json`, which composes the site again: a browser
 * reload shows edited or regenerated output. When that fails the viewer
 * receives the reason. The server binds `127.0.0.1` and `[::1]` in the
 * caller's scope; an interrupt frees the port. Requests that name another host
 * are refused, so a website cannot read the preview by pointing its own domain
 * at this machine (DNS rebinding).
 */
import * as Cause from 'effect/Cause'
import * as Effect from 'effect/Effect'
import * as HttpServerRequest from 'effect/http/HttpServerRequest'
import * as HttpServerResponse from 'effect/http/HttpServerResponse'
import * as Ref from 'effect/Ref'
import type { HttpApp } from '../services/http-listener.types'
import { previewDataFile } from './preview.compose'
import { forwardLoopback } from './preview.loopback'
import { openBrowser } from './preview.open'
import { requireFreePort } from './preview.port'
import type {
  ComposedSite,
  PreviewDeps,
  PreviewFile,
  ServeOptions,
  SiteFiles,
} from './preview.types'

/** The loopback address the preview server binds. */
const previewHost = '127.0.0.1'

/** Content types by extension; anything else is a plain download. */
const contentTypes: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.yaml': 'text/yaml; charset=utf-8',
}

/**
 * Index a site's files by path.
 * @param site - Composed site.
 * @returns Its files, keyed by their path relative to the site root.
 */
const byPath = ({ files }: ComposedSite): SiteFiles =>
  new Map(files.map((file) => [file.path, file]))

/**
 * The site path a request names.
 * @param url - Request URL.
 * @returns The path; the empty path is the page itself, and one that cannot be parsed or decoded names nothing.
 */
const requestedPath = (url: string): string | undefined => {
  try {
    const { pathname } = new URL(url, 'http://localhost')
    return decodeURIComponent(pathname.slice(1)) || 'index.html'
  } catch {
    return undefined
  }
}

/**
 * Whether a request was addressed to this machine by a loopback name.
 * @param host - `Host` header; only clients that are not browsers leave it out.
 * @returns `true` for `localhost`, its subdomains, `127.0.0.1` and `[::1]`, with any port.
 */
const isLocalHost = (host: string | undefined): boolean =>
  host === undefined ||
  /^(?:(?:[\w-]+\.)*localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)

/**
 * Answer with one file of the site.
 * @param deps - Platform services.
 * @param file - The file, if the site has it.
 * @returns The response; 404 when the file is unknown or no longer readable.
 */
const respond = (deps: PreviewDeps, file: PreviewFile | undefined) => {
  const missing = HttpServerResponse.text('Not found', { status: 404 })
  if (!file) return Effect.succeed(missing)
  const bytes =
    'content' in file
      ? Effect.succeed(new TextEncoder().encode(file.content))
      : deps.fs.readFile(file.copyFrom)
  return bytes.pipe(
    Effect.map((body) =>
      HttpServerResponse.uint8Array(body, {
        contentType:
          contentTypes[deps.path.extname(file.path)] ??
          'application/octet-stream',
        headers: { 'cache-control': 'no-store' },
      }),
    ),
    Effect.orElseSucceed(() => missing),
  )
}

/**
 * Build the request handler.
 * @param deps - Platform services.
 * @param site - The site's current files.
 * @param recompose - Composes the site again.
 * @returns An application answering the site's files; a failure or defect is a 500, and an interrupted request is left to the platform.
 */
const makeApp = (
  deps: PreviewDeps,
  site: Ref.Ref<SiteFiles>,
  recompose: ServeOptions['recompose'],
): HttpApp =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest
    if (!isLocalHost(request.headers.host))
      return HttpServerResponse.text(
        'The preview answers only on localhost and 127.0.0.1.',
        { status: 403 },
      )
    const path = requestedPath(request.url)
    if (path === previewDataFile) yield* Ref.set(site, byPath(yield* recompose))
    const files = yield* Ref.get(site)
    return yield* respond(
      deps,
      path === undefined ? undefined : files.get(path),
    )
  }).pipe(
    Effect.catch((failure) =>
      Effect.succeed(HttpServerResponse.text(failure.message, { status: 500 })),
    ),
    // Stopping the server is not a failed request, so interruption passes through.
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) =>
        Effect.logError('Preview request failed', cause).pipe(
          Effect.as(
            HttpServerResponse.text('The preview request failed.', {
              status: 500,
            }),
          ),
        ),
    ),
  )

/**
 * Serve a site until the caller is interrupted.
 * @param deps - Platform services.
 * @param site - Composed site.
 * @param options - Port, browser and callbacks.
 * @returns Never succeeds; `PreviewFailed` or `ServeFailed` when the port cannot be used.
 */
export const serve = Effect.fn('PreviewSite.serveSite')(function* (
  deps: PreviewDeps,
  site: ComposedSite,
  options: ServeOptions,
) {
  yield* requireFreePort(options.port, previewHost)
  const files = yield* Ref.make(byPath(site))
  const { port } = yield* deps.listener.listen(
    { host: previewHost, port: options.port },
    makeApp(deps, files, options.recompose),
  )
  yield* forwardLoopback(port, previewHost)
  const url = `http://localhost:${port}`
  yield* options.onReady(url)
  if (options.open) yield* openBrowser(deps, url)
  return yield* Effect.never
}, Effect.scoped)
