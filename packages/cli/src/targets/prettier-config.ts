/**
 * The `.prettierrc` of a monorepo package. Generated files are formatted with
 * specemit's fixed options, which a repository's own Prettier check would
 * reject, so the package states the options its files follow.
 */
import { specemitPrettierOptions } from '@specemit/sdk-generator-shared/formatting/code-formatter.config'
import type { TargetFile } from './target.types'

/** The configuration file, which applies to its folder and everything below it. */
const prettierConfigFile: TargetFile = {
  path: '.prettierrc',
  content: `${JSON.stringify(specemitPrettierOptions, null, 2)}\n`,
}

/**
 * Add the configuration to a package's files.
 * @param files - Planned files.
 * @param wanted - Whether the repository uses Prettier and the files are formatted with it.
 * @returns The files, with `.prettierrc` last when wanted.
 */
export const withPrettierConfig = (
  files: ReadonlyArray<TargetFile>,
  wanted: boolean,
): ReadonlyArray<TargetFile> =>
  wanted ? [...files, prettierConfigFile] : files
