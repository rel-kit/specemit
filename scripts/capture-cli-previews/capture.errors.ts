/**
 * The capture program's expected failures as `Data.TaggedError` classes. Each
 * names the step that failed and carries enough output to diagnose it without
 * rerunning; none carries environment values. The workflow reports them at the
 * edge and exits non-zero after every scope has finalized.
 */
import * as Data from 'effect/Data'

/** A child command exited non-zero, could not start, or ran past its deadline. */
export class CommandFailed extends Data.TaggedError('Capture.CommandFailed')<{
  /** The command line as run, executable first. */
  readonly command: string
  /** Why it failed: an exit status, a start error or a timeout. */
  readonly reason: string
  /** The last lines of combined output, for diagnosis. */
  readonly output: string
}> {
  override get message(): string {
    return `${this.command} failed: ${this.reason}\n${this.output}`
  }
}

/** The preview server never answered, or exited first. */
export class PreviewNotReady extends Data.TaggedError(
  'Capture.PreviewNotReady',
)<{
  /** The address that was polled. */
  readonly url: string
  /** What happened, including the server's last output. */
  readonly reason: string
}> {
  override get message(): string {
    return `The preview at ${this.url} is not ready: ${this.reason}`
  }
}

/** Chrome or the DevTools protocol failed during a named step. */
export class BrowserFailed extends Data.TaggedError('Capture.BrowserFailed')<{
  /** The step, such as `launch` or `Page.captureScreenshot`. */
  readonly step: string
  /** What went wrong. */
  readonly detail: string
}> {
  override get message(): string {
    return `Browser step ${this.step} failed: ${this.detail}`
  }
}

/** A view did not settle or showed the wrong theme. */
export class CaptureFailed extends Data.TaggedError('Capture.CaptureFailed')<{
  /** View id and theme, such as `docs-dark`. */
  readonly capture: string
  /** What was wrong with the page. */
  readonly detail: string
}> {
  override get message(): string {
    return `Capture ${this.capture} failed: ${this.detail}`
  }
}

/** Files could not be read or written. */
export class OutputFailed extends Data.TaggedError('Capture.OutputFailed')<{
  /** The path involved. */
  readonly path: string
  /** What failed. */
  readonly detail: string
}> {
  override get message(): string {
    return `${this.detail}: ${this.path}`
  }
}

/** Every failure the capture program reports. */
export type CaptureError =
  | CommandFailed
  | PreviewNotReady
  | BrowserFailed
  | CaptureFailed
  | OutputFailed
