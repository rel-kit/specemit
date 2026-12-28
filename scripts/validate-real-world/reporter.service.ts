/**
 * The `Reporter` service: the only writer of a run's results. `publish`
 * stores the full report as `<out>/results.json`, its Markdown rendering as
 * `<out>/results.md`, and prints one of the two on stdout: the Markdown
 * summary by default, the JSON report under `--json`. Progress is not printed
 * here; it is logged by the services as they work, and the program routes
 * logs to stderr so stdout holds nothing but this output.
 */
import path from 'node:path'
import * as Console from 'effect/Console'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { renderMarkdown } from './report.markdown'
import type { ReporterShape } from './reporter.types'
import { RunSettings } from './run-settings.service'
import { ReportFailed } from './validate.errors'
export type * from './reporter.types'

/** Writes result files and prints the summary. */
export class Reporter extends Context.Service<Reporter, ReporterShape>()(
  'specemit/real-world/Reporter',
) {
  /** Capture the file system and the output folder; define `publish`. */
  static readonly make = Effect.gen(function* () {
    const settings = yield* RunSettings
    const fs = yield* FileSystem.FileSystem

    /**
     * Write one result file.
     * @param name - File name inside the results folder.
     * @param text - Its content.
     * @returns Nothing; `ReportFailed` naming the path.
     */
    const write = (name: string, text: string) => {
      const file = path.join(settings.outDir, name)
      return fs
        .writeFileString(file, text)
        .pipe(
          Effect.mapError(
            (error) => new ReportFailed({ path: file, detail: error.message }),
          ),
        )
    }

    const publish: ReporterShape['publish'] = Effect.fn('Reporter.publish')(
      function* (report) {
        const json = `${JSON.stringify(report, null, 2)}\n`
        const markdown = renderMarkdown(report)
        yield* write('results.json', json)
        yield* write('results.md', markdown)
        yield* Console.log(settings.flags.json ? json : markdown)
      },
    )

    return Reporter.of({ publish })
  })

  /** The live Layer; needs `RunSettings` and `FileSystem`. */
  static readonly layer = Layer.effect(this, this.make)
}
