/**
 * Arranges the standalone MCP project as a workspace package that uses the SDK
 * package (`options.package`). Tools move to `src/tools/` and extend the SDK's
 * resource classes. A resource whose tools differ from the SDK (see
 * `sdk-comparison.ts`) keeps its own code under `src/resources/`, built on the
 * SDK's client and base class; no other SDK code is kept. Relative imports
 * follow the files and lose their `.js` extension, because Bun and `jiti` run
 * the source. Package files come from `mcp-package.files.ts`. Pure.
 */
import path from 'node:path'
import {
  moduleSpecifiers,
  renameModuleSpecifiers,
} from '@specemit/sdk-generator-core/generator/artifact-workflows/module-specifiers'
import { sameOperations } from '@specemit/sdk-generator-core/generator/artifact-workflows/sdk-comparison'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { packageFiles } from './mcp-package.files'
import type { McpPackageInput } from './mcp-package.types'

/** Folder of the embedded SDK in the standalone project. */
const embeddedSdk = 'src/sdk/'

/** Files of the standalone project that the package writes differently. */
const rewritten: ReadonlySet<string> = new Set([
  'package.json',
  'tsconfig.json',
  'README.md',
])

/**
 * Find the file a relative import names.
 * @param from - Path of the importing file.
 * @param specifier - Specifier with a `.js` extension.
 * @returns Path of the TypeScript file.
 */
const importedFile = (from: string, specifier: string): string =>
  path.posix
    .join(path.posix.dirname(from), specifier)
    .replace(/(?:\.js)?$/, '.ts')

/**
 * Tell whether an embedded SDK file must come along with a resource that imports it.
 * @param file - Path in the standalone project.
 * @returns True for resource and shared type files; false for the client, core and base class, which the SDK package provides.
 */
const belongsToResource = (file: string): boolean =>
  /^src\/sdk\/(?:resources\/.+\/|shared\.)/.test(file)

/**
 * List the embedded SDK files the package keeps.
 * @param options - What the package is made from.
 * @returns Paths of the differing resources and of what they import, in the standalone project.
 */
const ownSdkFiles = ({
  files,
  domains,
  sdk,
}: McpPackageInput): ReadonlySet<string> => {
  const contents = new Map(files.map((file) => [file.path, file.content]))
  /**
   * Index files by their path in the SDK.
   * @param list - Generated files.
   * @param root - Folder that holds the SDK's source.
   * @returns Contents by SDK path.
   */
  const sdkFiles = (list: readonly ArtifactFile[], root: string) =>
    new Map(
      list
        .filter((file) => file.path.startsWith(root))
        .map((file) => [file.path.slice(root.length), file.content]),
    )
  const projected = sdkFiles(files, embeddedSdk)
  const published = sdkFiles(sdk, 'src/')
  const own = new Set<string>()
  /**
   * Keep a file and the resource files it imports.
   * @param file - Path in the standalone project.
   * @returns Nothing; the files are added to `own`.
   */
  const keep = (file: string): void => {
    const content = contents.get(file)
    if (own.has(file) || content === undefined || !belongsToResource(file))
      return
    own.add(file)
    for (const specifier of moduleSpecifiers(content))
      if (specifier.startsWith('.')) keep(importedFile(file, specifier))
  }
  for (const domain of domains)
    if (!sameOperations(domain, projected, published))
      keep(`${embeddedSdk}${domain.resourceFile}.ts`)
  return own
}

/**
 * Find a file's place in the package.
 * @param file - Path in the standalone project.
 * @param own - Embedded SDK files the package keeps.
 * @returns The path in the package, or none for a file it does not have.
 */
const packagePath = (
  file: string,
  own: ReadonlySet<string>,
): string | undefined => {
  if (rewritten.has(file)) return undefined
  if (!file.startsWith(embeddedSdk)) return file
  const inSdk = file.slice(embeddedSdk.length)
  if (inSdk.endsWith('.tools.ts'))
    return inSdk.replace(/^resources\//, 'src/tools/')
  return own.has(file) ? `src/${inSdk}` : undefined
}

/**
 * Name an SDK module the way the SDK package exports it.
 * @param file - Path in the standalone project, under the embedded SDK.
 * @param sdkName - Name of the SDK package.
 * @returns The package name for the entry point, else a subpath of it.
 */
const sdkSpecifier = (file: string, sdkName: string): string => {
  const module = file.slice(embeddedSdk.length).replace(/\.ts$/, '')
  return module === 'index' ? sdkName : `${sdkName}/${module}`
}

/**
 * Point a file's relative imports at the package's files or at the SDK package.
 * @param file - File of the standalone project.
 * @param places - Path in the package of every file it keeps.
 * @param sdkName - Name of the SDK package.
 * @returns The source with its module specifiers replaced.
 */
const renameImports = (
  file: ArtifactFile,
  places: ReadonlyMap<string, string>,
  sdkName: string,
): string => {
  const folder = path.posix.dirname(places.get(file.path) ?? file.path)
  return renameModuleSpecifiers(file.content, (specifier) => {
    if (!specifier.startsWith('.')) return specifier
    const target = importedFile(file.path, specifier)
    const local = places.get(target)?.replace(/\.ts$/, '')
    return local === undefined
      ? sdkSpecifier(target, sdkName)
      : path.posix.relative(folder, local).replace(/^(?!\.)/, './')
  })
}

/**
 * Arrange the project as a workspace package.
 * @param input - Standalone files, the SDK package's files and the package options.
 * @returns The package's files, unformatted.
 */
export const arrangeMcpPackage = (
  input: McpPackageInput,
): readonly ArtifactFile[] => {
  const own = ownSdkFiles(input)
  const places = new Map(
    input.files.flatMap(({ path: file }) => {
      const place = packagePath(file, own)
      return place === undefined ? [] : [[file, place] as const]
    }),
  )
  const moved = input.files.flatMap((file) => {
    const place = places.get(file.path)
    if (place === undefined) return []
    if (!place.endsWith('.ts')) return [file]
    const content = renameImports(file, places, input.options.sdk.name)
    return [{ path: place, content }]
  })
  const resources = input.domains
    .filter(({ resourceFile }) => own.has(`${embeddedSdk}${resourceFile}.ts`))
    .map(({ resourceFile }) => resourceFile)
  const hasEnvironment = places.has('.env.example')
  return [...moved, ...packageFiles(input, { resources, hasEnvironment })]
}
