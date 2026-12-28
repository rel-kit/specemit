/** Types for the `ChromeBrowser` service. */
import type * as Effect from 'effect/Effect'
import type * as Scope from 'effect/Scope'
import type {
  BrowserFailed,
  CaptureFailed,
  CommandFailed,
} from './capture.errors'
import type { CapturedImage, PreviewView, ProjectPaths } from './capture.types'

/** A running headless Chrome that can photograph preview views. */
export interface BrowserHandle {
  /**
   * Capture one view at the fixed viewport.
   * @param origin - Preview origin such as `http://localhost:47213`.
   * @param view - View to capture.
   * @param paths - The temporary project; none of its paths may appear on the page.
   * @returns The PNG; fails with `CaptureFailed` when the page does not settle.
   */
  readonly capture: (
    origin: string,
    view: PreviewView,
    paths: ProjectPaths,
  ) => Effect.Effect<CapturedImage, CaptureFailed>
}

/** Launches headless Chrome. */
export interface ChromeBrowserShape {
  /**
   * Start Chrome with its own profile folder and connect to it.
   * @returns A handle; Chrome stops (SIGINT, then SIGKILL) and its profile folder is removed when the scope closes.
   */
  readonly launch: () => Effect.Effect<
    BrowserHandle,
    BrowserFailed | CommandFailed,
    Scope.Scope
  >
}
