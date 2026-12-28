/**
 * Captures one view through a `CdpConnection`: open an isolated
 * page (`page-session.ts`), navigate, wait until the page has settled (two
 * identical layout fingerprints 400 ms apart, see `page-settle.ts`), check
 * that no path of this machine (home folder, repository, temporary project) is
 * anywhere in the page or the Scalar frame, and take a PNG screenshot of the
 * viewport. Any browser failure is reported as a `CaptureFailed` naming the
 * view.
 */
import { homedir } from 'node:os'
import * as Effect from 'effect/Effect'
import * as Schedule from 'effect/Schedule'
import { BrowserFailed, CaptureFailed } from './capture.errors'
import type { CapturedImage, PreviewView, ProjectPaths } from './capture.types'
import type { CdpConnection } from './cdp.connection'
import { NoResult, ScreenshotResult } from './cdp.schemas'
import type { PageSession } from './page-session.types'
import { evaluate, openPage } from './page-session'
import { leakExpression, settleExpression } from './page-settle'

/**
 * Poll until two consecutive fingerprints agree and are not empty.
 * @param page - The page session.
 * @param view - View being captured.
 * @returns The fingerprint; fails with `BrowserFailed` after 200 retries.
 */
const waitUntilSettled = (page: PageSession, view: PreviewView) => {
  const probe = Effect.gen(function* () {
    const first = yield* evaluate(page, settleExpression(view))
    yield* Effect.sleep('400 millis')
    const second = yield* evaluate(page, settleExpression(view))
    if (first === '' || first !== second)
      return yield* new BrowserFailed({ step: 'settle', detail: second })
    return second
  })
  return probe.pipe(
    Effect.retry({ schedule: Schedule.spaced('300 millis'), times: 200 }),
  )
}

/**
 * Check that no path of this machine is on the page.
 * @param page - The page session.
 * @param label - View id, for the failure.
 * @param paths - The temporary project and the repository.
 * @returns Nothing; fails with `CaptureFailed` when the page shows a path of this machine.
 */
const verifyPage = Effect.fn('capturePage.verify')(function* (
  page: PageSession,
  label: string,
  paths: ProjectPaths,
) {
  const forbidden = [paths.project, paths.repository, homedir()]
  const leaked = yield* evaluate(page, leakExpression(forbidden))
  if (leaked !== '')
    return yield* new CaptureFailed({
      capture: label,
      detail: `the page still shows a path of this machine (${leaked.length} characters)`,
    })
})

/**
 * Capture a view.
 * @param connection - The browser connection.
 * @param origin - Preview origin.
 * @param view - View to capture.
 * @param paths - The temporary project; none of its paths may appear on the page.
 * @returns The PNG bytes; fails with `CaptureFailed` when the page never settles or shows a path of this machine.
 */
export const capturePage = Effect.fn('capturePage')(function* (
  connection: CdpConnection,
  origin: string,
  view: PreviewView,
  paths: ProjectPaths,
) {
  const label = view.id
  return yield* Effect.scoped(
    Effect.gen(function* () {
      const page = yield* openPage(connection)
      yield* page.send(
        'Page.navigate',
        { url: `${origin}${view.route}` },
        NoResult,
      )
      const fingerprint = yield* waitUntilSettled(page, view)
      yield* verifyPage(page, label, paths)
      yield* Effect.logDebug(`${label} settled: ${fingerprint}`)
      const { data } = yield* page.send(
        'Page.captureScreenshot',
        { format: 'png', captureBeyondViewport: false },
        ScreenshotResult,
      )
      const bytes = Buffer.from(data, 'base64')
      const image: CapturedImage = {
        view,
        fileName: `${label}.png`,
        bytes,
      }
      return image
    }),
  ).pipe(
    Effect.catchTag('Capture.BrowserFailed', (error) =>
      Effect.fail(new CaptureFailed({ capture: label, detail: error.message })),
    ),
  )
})
