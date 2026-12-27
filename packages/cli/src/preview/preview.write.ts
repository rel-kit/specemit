/**
 * Writes a composed site into `.specemit/preview/`. The folders the preview
 * owns (`content/`, `public/`) and its `blume.config.ts` are recreated on every
 * run, so the site always reflects the files on disk; Blume's own `.blume/`
 * cache and `dist/` are left alone. Copies read from the output folder, which
 * is never written. A platform failure is `OutputWriteFailed` (exit 1).
 */
import * as Effect from 'effect/Effect'
import { OutputWriteFailed } from '../errors'
import type { PreviewDeps, PreviewFile } from './preview.types'

/**
 * Recreate the preview folder's owned files.
 * @param deps - Platform services.
 * @param root - Absolute preview folder.
 * @param files - Files to write, paths relative to `root`.
 * @returns A lazy write.
 */
export const writeSite = Effect.fn('PreviewSite.write')(function* (
  deps: PreviewDeps,
  root: string,
  files: ReadonlyArray<PreviewFile>,
) {
  const { fs, path } = deps
  const failed = (target: string) => (error: { readonly message: string }) =>
    new OutputWriteFailed({ path: target, detail: error.message })
  for (const owned of ['content', 'public', 'blume.config.ts'])
    yield* fs
      .remove(path.join(root, owned), { recursive: true, force: true })
      .pipe(Effect.mapError(failed(owned)))
  yield* Effect.forEach(
    files,
    (file) => {
      const target = path.join(root, ...file.path.split('/'))
      const write =
        'content' in file
          ? fs.writeFileString(target, file.content)
          : fs.copyFile(file.copyFrom, target)
      return fs
        .makeDirectory(path.dirname(target), { recursive: true })
        .pipe(Effect.andThen(write), Effect.mapError(failed(file.path)))
    },
    { concurrency: 8, discard: true },
  )
})
