/** Lists the files of the generated documentation pages for `preview.docs.ts`. */
import * as Effect from 'effect/Effect'
import type { UsageError } from '../errors'
import { requireInside } from './preview.paths'
import type { ComposeInput, PreviewDeps } from './preview.types'

/**
 * List what is in the pages' folder.
 * @param deps - Platform services.
 * @param input - Output folder, which every entry must be in.
 * @param root - Absolute folder of the pages.
 * @param cannotRead - Failure for a folder that cannot be listed.
 * @returns Entries relative to `root` with `/` separators, sorted; `UsageError` when one links out of the output folder.
 */
export const listEntries = Effect.fn('PreviewSite.listDocs')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
  root: string,
  cannotRead: UsageError,
) {
  const entries = (yield* deps.fs
    .readDirectory(root, { recursive: true })
    .pipe(Effect.mapError(() => cannotRead)))
    .map((entry) => entry.split(deps.path.sep).join('/'))
    .sort()
  yield* requireInside(
    deps,
    { directory: input.outDir, display: input.outDisplay },
    entries.map((entry) => deps.path.join(root, entry)),
  )
  return entries
})
