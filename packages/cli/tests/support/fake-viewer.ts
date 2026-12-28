/**
 * A stand-in for the built preview viewer, so preview specs need no Vite
 * build. `fakeViewer` writes it to its own temporary folder; pass that folder
 * as the harness's `viewer` option.
 */
import * as Effect from 'effect/Effect'
import { tempDir, writeFiles } from './files'

/** Text of the fake page, to recognize it in a built or served site. */
export const fakeViewerPage = '<h1>fake viewer</h1>'

/**
 * Write the fake viewer.
 * @returns Its folder, removed when the test's scope closes.
 */
export const fakeViewer = Effect.gen(function* () {
  const folder = yield* tempDir
  yield* writeFiles(folder, {
    'index.html': fakeViewerPage,
    'assets/app.js': 'export {}',
  })
  return folder
})
