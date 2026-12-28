/**
 * Helpers for the preview specs: a generated project, the data a built preview
 * shows, files that contain an absolute path of this machine, and the manifest
 * files whose bytes on disk no longer match their recorded hash.
 */
import { expect } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import { createHash } from 'node:crypto'
import type { PreviewData } from '@specemit/preview-viewer'
import { Manifest } from '../../src/manifest/manifest.schemas'
import { fixture, readText, runCommand, tempDir, writeFiles } from './harness'

/**
 * A project with one generated target in `out/`.
 * @param target - Target to generate.
 * @returns The project folder.
 */
export const projectWith = (target: string) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['generate', fixture('petstore-v3.json'), '-t', target, '-o', 'out'],
      { cwd },
    )
    expect(run.code).toBe(0)
    return cwd
  })

/**
 * Add a file to a built site as if the build had written it.
 * @param site - Absolute folder of the built site.
 * @param file - Path relative to the site.
 * @returns A lazy write of the file and the record that lists it.
 */
export const listInRecord = (site: string, file: string) =>
  Effect.gen(function* () {
    const record = JSON.parse(yield* readText(`${site}/preview-files.json`))
    record.files.push(file)
    yield* writeFiles(site, {
      [file]: 'old',
      'preview-files.json': JSON.stringify(record),
    })
  })

/**
 * The data the viewer renders.
 * @param site - Snapshot of the built site.
 * @returns Its `preview-data.json`.
 */
export const previewData = (
  site: Readonly<Record<string, string>>,
): PreviewData => JSON.parse(site['preview-data.json'] ?? '{}')

/**
 * Files that contain an absolute path of this machine.
 * @param cwd - The spec's working folder.
 * @param site - Snapshot of the built site.
 * @returns Paths of the offending files.
 */
export const absolutePaths = (
  cwd: string,
  site: Readonly<Record<string, string>>,
): string[] =>
  Object.entries(site)
    .filter(([, text]) =>
      [cwd, '/Users/', '/home/', '/private/', '/var/folders/'].some((p) =>
        text.includes(p),
      ),
    )
    .map(([path]) => path)

/**
 * Every manifest file's recorded hash against the file on disk.
 * @param files - Snapshot of the output folder.
 * @returns Paths whose bytes no longer match.
 */
export const mismatches = (
  files: Readonly<Record<string, string>>,
): string[] => {
  const { targets } = Schema.decodeSync(Schema.fromJsonString(Manifest))(
    files['specemit.manifest.json'] ?? '{}',
  )
  return Object.entries(targets).flatMap(([target, record]) =>
    record.files.flatMap((file) => {
      const content = files[`${target}/${file.path}`]
      const hash =
        content === undefined
          ? ''
          : createHash('sha256').update(content).digest('hex')
      return hash === file.sha256 ? [] : [`${target}/${file.path}`]
    }),
  )
}
