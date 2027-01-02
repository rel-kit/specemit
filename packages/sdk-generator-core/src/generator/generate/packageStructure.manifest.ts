/**
 * `package.json` entries of an SDK arranged as a workspace package
 * (`package.structure`). The package is private and exports its source, so apps
 * use it without a build. Besides the entry point it exports the client, core
 * and resource modules, which the MCP package needs. They are patterns, so a new
 * API resource needs no edit of an existing `package.json`. Pure.
 */
import type { OutputLanguage } from '@specemit/sdk-generator-shared/types/config'
import type { SdkPackageStructure } from '@specemit/sdk-generator-shared/types/packageStructure'
import type { PackageEntries } from './packageStructure.types'

/** TypeScript version for a repository that has none; the one generated output is tested with. */
const ownTypescriptVersion = '5.5.3'

/**
 * Build the entries that depend on the package structure.
 * @param structure - Structure option.
 * @param outputLanguage - Language of the source; JavaScript has its types in `.d.ts` files.
 * @returns Entry point, types, files, scripts, subpath exports and development dependencies.
 */
export const packageEntries = (
  structure: SdkPackageStructure,
  outputLanguage: OutputLanguage | undefined,
): PackageEntries => {
  const [source, types] =
    outputLanguage === 'javascript' ? ['js', 'd.ts'] : ['ts', 'ts']
  /**
   * Export one module, or one folder of modules, of the source.
   * @param module - Path under `src/` without extension; may hold `*`.
   * @returns Conditions in the order TypeScript and bundlers read them.
   */
  const exported = (module: string) => ({
    types: `./src/${module}.${types}`,
    import: `./src/${module}.${source}`,
    default: `./src/${module}.${source}`,
  })
  const { typeCheckScript } = structure
  return {
    entrypoint: `./src/index.${source}`,
    types: `./src/index.${types}`,
    files: ['src/'],
    scripts: typeCheckScript ? { [typeCheckScript]: 'tsc --noEmit' } : {},
    exports: {
      './client': exported('client'),
      './core/*': exported('core/*'),
      './resources/*': exported('resources/*'),
    },
    devDependencies: {
      typescript: structure.typescriptVersion ?? ownTypescriptVersion,
    },
  }
}
