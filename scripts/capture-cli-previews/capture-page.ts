/**
 * Captures one view in one theme through a `CdpConnection`: open an isolated
 * page (`page-session.ts`), navigate, wait until the page has settled (two
 * identical layout fingerprints 400 ms apart, see `page-settle.ts`), check
 * that Blume applied the requested theme and that no path of this machine (home
 * folder, repository, temporary project) is anywhere in the page or the Scalar
 * frame, and take a PNG screenshot of the viewport. Any browser failure is reported as a `CaptureFailed` naming the
 * view and theme.
 */
import { homedir } from 'node:os'
import * as Effect from 'effect/Effect'
import * as Schedule from 'effect/Schedule'
import { BrowserFailed, CaptureFailed } from './capture.errors'
import type {
  CapturedImage,
  PreviewTheme,
  PreviewView,
  ProjectPaths,
} from './capture.types'
import type { CdpConnection } from './cdp.connection'
import { NoResult, ScreenshotResult } from './cdp.schemas'
import type { PageSession } from './page-session'
import { evaluate, openPage } from './page-session'
import {
  leakExpression,
  settleExpression,
  themeExpression,
} from './page-settle'

/** Poll until two consecutive fingerprints agree and are not empty. */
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
 * Check the theme and that no path of this machine is on the page.
 * @returns Nothing; fails with `CaptureFailed` when the page shows the wrong theme or a path of this machine.
 */
const verifyPage = Effect.fn('capturePage.verify')(function* (
  page: PageSession,
  label: string,
  theme: PreviewTheme,
  paths: ProjectPaths,
) {
  const applied = yield* evaluate(page, themeExpression)
  if (applied !== theme)
    return yield* new CaptureFailed({
      capture: label,
      detail: `page shows the ${applied} theme`,
    })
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
 * @param theme - Appearance to capture it in.
 * @param paths - The temporary project; none of its paths may appear on the page.
 * @returns The PNG bytes; fails with `CaptureFailed` when the page never settles, shows another theme or shows a path of this machine.
 */
export const capturePage = Effect.fn('capturePage')(function* (
  connection: CdpConnection,
  origin: string,
  view: PreviewView,
  theme: PreviewTheme,
  paths: ProjectPaths,
) {
  const label = `${view.id}-${theme}`
  return yield* Effect.scoped(
    Effect.gen(function* () {
      const page = yield* openPage(connection, theme)
      yield* page.send(
        'Page.navigate',
        { url: `${origin}${view.route}` },
        NoResult,
      )
      const fingerprint = yield* waitUntilSettled(page, view)
      yield* verifyPage(page, label, theme, paths)
      yield* Effect.logDebug(`${label} settled: ${fingerprint}`)
      const { data } = yield* page.send(
        'Page.captureScreenshot',
        { format: 'png', captureBeyondViewport: false },
        ScreenshotResult,
      )
      const bytes = Buffer.from(data, 'base64')
      const image: CapturedImage = {
        view,
        theme,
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
