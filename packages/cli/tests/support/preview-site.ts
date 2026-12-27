/**
 * Checks over a composed preview for the compose specs: pages that contain an
 * absolute path of this machine, the `description` line of a page, and the
 * manifest files whose bytes on disk no longer match their recorded hash.
 */
import { createHash } from 'node:crypto'

/**
 * Pages that contain an absolute path of this machine.
 * @param cwd - The spec's working folder.
 * @param site - Snapshot of the composed `content/` folder.
 * @returns Paths of the offending pages.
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
 * The `description` line of a page's frontmatter.
 * @param page - MDX text.
 * @returns The line, or an empty string.
 */
export const subtitle = (page: string | undefined): string =>
  page?.split('\n').find((line) => line.startsWith('description:')) ?? ''

/**
 * Every manifest file's recorded hash against the file on disk.
 * @param files - Snapshot of the output folder.
 * @returns Paths whose bytes no longer match.
 */
export const mismatches = (
  files: Readonly<Record<string, string>>,
): string[] => {
  const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
  return Object.entries(manifest.targets).flatMap(([target, record]) =>
    (
      record as { files: Array<{ path: string; sha256: string }> }
    ).files.flatMap((file) => {
      const content = files[`${target}/${file.path}`]
      const hash =
        content === undefined
          ? ''
          : createHash('sha256').update(content).digest('hex')
      return hash === file.sha256 ? [] : [`${target}/${file.path}`]
    }),
  )
}
