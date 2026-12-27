/**
 * The CLI's name and version, read from `packages/cli/package.json` at build
 * time (tsup inlines the JSON). `--version`, the manifest's `cli` block and the
 * `--json` document all use these values, so a release changes them in one place.
 */
import packageJson from '../package.json'

/** Published package and executable name. */
export const cliName = 'specemit'

/** Published package version. */
export const cliVersion: string = packageJson.version
