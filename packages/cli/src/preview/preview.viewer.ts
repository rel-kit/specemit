/**
 * Finds the built preview viewer (`@specemit/preview-viewer`), the page every
 * preview site is served with. The published CLI carries it in
 * `dist/assets/preview` (`tsup` copies it there); from workspace source it is
 * `packages/preview-viewer/dist`. Specs replace the folder through
 * `PreviewViewerFolder`.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import { fileURLToPath } from 'node:url'
import { PreviewFailed } from '../errors'
import type { PreviewDeps, PreviewFile } from './preview.types'

/** Folders that may hold the viewer, best first. */
const viewerFolders: ReadonlyArray<string> = [
  './assets/preview',
  '../../../preview-viewer/dist',
].map((folder) => fileURLToPath(new URL(folder, import.meta.url)))

/** Folders searched for the built viewer; the first with an `index.html` wins. */
export class PreviewViewerFolder extends Context.Reference<
  ReadonlyArray<string>
>('specemit/cli/PreviewViewerFolder', { defaultValue: () => viewerFolders }) {}

/**
 * List the viewer's files.
 * @param deps - Platform services.
 * @returns Copies for the site root; `PreviewFailed` when the viewer was not built.
 */
export const viewerFiles = Effect.fn('PreviewSite.viewerFiles')(function* (
  deps: PreviewDeps,
) {
  const { fs, path } = deps
  for (const folder of yield* PreviewViewerFolder) {
    const entries = yield* fs
      .readDirectory(folder, { recursive: true })
      .pipe(Effect.orElseSucceed((): string[] => []))
    if (!entries.includes('index.html')) continue
    // Every built file has an extension; the other entries are folders.
    return entries
      .filter((entry) => path.extname(entry) !== '')
      .map(
        (entry): PreviewFile => ({
          path: entry.split(path.sep).join('/'),
          copyFrom: path.join(folder, entry),
        }),
      )
  }
  return yield* new PreviewFailed({
    detail:
      'the preview page is missing from this installation. Reinstall specemit; in the Specemit repository, run `bun run --cwd packages/preview-viewer build`.',
  })
})
