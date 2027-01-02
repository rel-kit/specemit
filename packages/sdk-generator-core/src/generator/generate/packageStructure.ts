/**
 * Arranges a generated SDK as a workspace package (`package.structure`). Source
 * files move under `src/` unchanged, so their relative imports stay valid,
 * `README.md` and `package.json` stay at the root beside a new `tsconfig.json`,
 * and the Markdown pages move from `docs/` to `references/sdk/` with their links
 * and imports rewritten (`packageStructure.markdown.ts`). It runs on the
 * artifacts after the output language is applied; `package.json` entries come
 * from `packageStructure.manifest.ts`. Pure and synchronous.
 */
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { GeneratedSdkArtifactInput } from './artifacts'
import { packageNameFromConfig } from './packageJson'
import { importFromPackage, linkToFiles } from './packageStructure.markdown'

/** Folder of the Markdown pages in the flat layout. */
const flatDocs = 'docs/'

/** Folder of the API reference pages in the flat layout. */
const flatReference = `${flatDocs}reference/`

/** Folder of the Markdown pages in the package. */
const packageDocs = 'references/sdk/'

/**
 * Tell whether a file is a Markdown or MDX page.
 * @param path - File path.
 * @returns True for `.md` and `.mdx` files.
 */
const isPage = (path: string): boolean => /\.mdx?$/.test(path)

/**
 * Write the package's TypeScript configuration.
 * @param includeTests - Whether the package holds generated tests, which need Bun's types.
 * @returns The `tsconfig.json` artifact; it resolves modules like a bundler, because the source imports have no file extension.
 */
const tsconfig = (includeTests: boolean): GeneratedSdkArtifactInput => ({
  path: 'tsconfig.json',
  kind: 'metadata',
  content: `${JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        lib: ['ES2022', 'DOM', 'DOM.Iterable'],
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        types: includeTests ? ['bun-types'] : [],
      },
      include: ['src'],
    },
    null,
    2,
  )}\n`,
})

/**
 * Find a file's place in the package.
 * @param options - File of the flat layout.
 * @returns Its path relative to the package folder.
 */
const packagePath = ({ path, kind }: GeneratedSdkArtifactInput): string => {
  if (path.startsWith(flatDocs))
    return `${packageDocs}${path.slice(flatDocs.length)}`
  return kind === 'metadata' || isPage(path) ? path : `src/${path}`
}

/**
 * Arrange generated files as a workspace package.
 * @param config - Resolved generator options; `package.structure` selects the arrangement.
 * @param artifacts - Files of the flat layout, in the output language.
 * @returns The files in the package's structure, or the same files when no structure is set.
 */
export const arrangePackage = (
  config: Config,
  artifacts: readonly GeneratedSdkArtifactInput[],
): readonly GeneratedSdkArtifactInput[] => {
  const structure = config.package?.structure
  if (!structure) return artifacts
  const kept = artifacts.filter(
    ({ path }) =>
      structure.referencePages !== false || !path.startsWith(flatReference),
  )
  const paths = new Set(kept.map(({ path }) => path))
  const name = packageNameFromConfig(config)
  const moved = kept.map((artifact) => ({
    ...artifact,
    path: packagePath(artifact),
    content: isPage(artifact.path)
      ? importFromPackage(linkToFiles(artifact, paths), name)
      : artifact.content,
  }))
  return [...moved, tsconfig(config.includeTests === true)]
}
