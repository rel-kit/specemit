/**
 * Executable schema for `preview-files.json`, which `specemit preview --build`
 * leaves in the folder it writes. `preview.record.ts` decodes it before
 * anything is deleted, so a path that leaves the folder is refused here.
 */
import * as Schema from 'effect/Schema'
import { isSafeRelativePath } from '../services/output-writer.plan'

/** The files one `--build` wrote. */
export const BuildRecord = Schema.Struct({
  /** Tells the record from an unrelated file of the same name. */
  generator: Schema.Literal('specemit preview'),
  /** Path of every file of the site, relative to the folder, with `/` separators. */
  files: Schema.Array(
    Schema.String.check(
      Schema.makeFilter(isSafeRelativePath, {
        expected: 'a file path inside the built folder',
      }),
    ),
  ),
})

/** Text of `preview-files.json`. */
export const BuildRecordText = Schema.fromJsonString(BuildRecord)
