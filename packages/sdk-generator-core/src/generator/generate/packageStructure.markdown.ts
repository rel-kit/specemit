/**
 * Rewrites the Markdown of a generated SDK for the package structure. Examples
 * import the package by name, as an app does, and links name the file they lead
 * to. MDX pages keep their links: those are documentation site routes, the same
 * as in the `docs` target's pages. Pure and synchronous.
 */
import nodePath from 'node:path'
import type { GeneratedSdkArtifactInput } from './artifacts'

/** An import of the SDK's entry point in an example, at the start of its line so that prose does not match. */
const entryImport = /^((?:import\b|\})[^\n]*\bfrom\s+)(['"])\.\/index\2/gm

/** A Markdown link whose target is relative: no scheme, root path or anchor alone. */
const relativeLink = /\]\((?![a-z][a-z0-9+.-]*:|[/#])([^)\s#]+)(#[^)\s]*)?\)/gi

/**
 * Make the examples of a page import the SDK by its package name.
 * @param content - Markdown or MDX text.
 * @param packageName - Name of the SDK package.
 * @returns The text with every `./index` import replaced; the quotes stay.
 */
export const importFromPackage = (
  content: string,
  packageName: string,
): string =>
  content.replace(
    entryImport,
    (_match, from: string, quote: string) =>
      `${from}${quote}${packageName}${quote}`,
  )

/**
 * Reduce a path to what class names keep of it.
 * @param path - File path.
 * @returns The path in lower case, without separators inside names and without digits at their start.
 */
const looseName = (path: string): string =>
  path
    .toLowerCase()
    .replace(/[^\p{L}\p{N}/]/gu, '')
    .replace(/(^|\/)\d+/g, '$1')

/**
 * Make a page's links name the files they lead to.
 * @param page - Page with its path in the flat layout.
 * @param paths - Paths of every generated file in the flat layout.
 * @returns The page's text; a link that leads to no generated file, such as one the API description wrote, is unchanged.
 * @remarks A resource page (`docs/pet.md`) links to its operations by file name, and they are in the folder named after it, so that folder is tried first. The overview names a group's page after its class (`logs1.md` for the tag `Logs 1`, whose page is `logs-1.md`), so a name without an exact match is compared by what class names keep.
 */
export const linkToFiles = (
  page: Pick<GeneratedSdkArtifactInput, 'path' | 'content'>,
  paths: ReadonlySet<string>,
): string => {
  if (!page.path.endsWith('.md')) return page.content
  const folder = nodePath.posix.dirname(page.path)
  const ownFolder = page.path.replace(/\.md$/, '')
  return page.content.replace(
    relativeLink,
    (link, target: string, anchor: string | undefined) => {
      const file = [ownFolder, folder]
        .map((base) => nodePath.posix.join(base, target))
        .flatMap((path) => [path, `${path}.md`])
        .map((path) =>
          paths.has(path)
            ? path
            : [...paths].find((other) => looseName(other) === looseName(path)),
        )
        .find((path) => path !== undefined)
      return file === undefined
        ? link
        : `](${nodePath.posix.relative(folder, file)}${anchor ?? ''})`
    },
  )
}
