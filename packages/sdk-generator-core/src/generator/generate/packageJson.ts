import path from 'node:path'
import ts from 'typescript'
import type { GeneratedSdkArtifactInput } from './artifacts'
import { normalizePackageName } from './packageName'
import { packageEntries } from './packageStructure.manifest'

import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { createDocsPublishConflictIssue } from '@specemit/sdk-generator-shared/generator/generate/issues'

/**
 * Package name from config for SDK generation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
export const packageNameFromConfig = (config: Config): string => {
  const configuredName = config.package?.name ?? config.name
  if (configuredName) {
    return normalizePackageName(configuredName)
  }

  return (
    normalizePackageName(path.basename(config.output.path)) || 'generated-sdk'
  )
}

/**
 * Docs exclusion patterns used by SDK generation.
 */
const docsExclusionPatterns = ['!docs/', '!docs/**']

/**
 * Test docs include pattern under the SDK generation contract.
 * @param pattern - Source regular expression or naming pattern used by this helper.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isDocsIncludePattern = (pattern: string): boolean => {
  const normalized = pattern
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/+$/g, '')

  if (!normalized || normalized.startsWith('!')) {
    return false
  }

  return normalized === 'docs' || normalized.startsWith('docs/')
}

/**
 * Resolve package json issues from the supplied SDK generation inputs.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `GenerationIssue[]` result.
 */
export const getPackageJsonIssues = (config: Config): GenerationIssue[] => {
  const files = config.package?.files ?? []
  const includesDocs = files.some(isDocsIncludePattern)

  if (!includesDocs) {
    return []
  }

  return [
    createDocsPublishConflictIssue({
      field: 'files',
      message:
        'Package metadata field "files" explicitly includes generated docs, which conflicts with excluding docs from the default publishable file set.',
    }),
  ]
}

/**
 * Default entrypoint for SDK generation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
const defaultEntrypoint = (config: Config): string =>
  config.outputLanguage === 'javascript' ? './index.js' : './index.ts'

/**
 * Default types entrypoint for SDK generation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `string` result.
 */
const defaultTypesEntrypoint = (config: Config): string =>
  config.outputLanguage === 'javascript' ? './index.d.ts' : './index.ts'

/**
 * Resolve package files from the supplied SDK generation inputs.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param metadata - Package or artifact metadata retained at the public boundary.
 * @returns The `string[]` result.
 */
const getPackageFiles = (
  config: Config,
  metadata: NonNullable<Config['package']>,
): string[] => {
  const files = metadata.files?.length
    ? metadata.files
    : config.outputLanguage === 'javascript'
      ? ['*.js', '*.d.ts', 'core/', '*/']
      : ['*.ts', 'core/', '*/']

  return [
    ...new Set([
      ...files,
      ...(config.includeTests ? ['tests/'] : []),
      ...docsExclusionPatterns,
    ]),
  ]
}

/** Versions exercised by the isolated generated-client fixtures. */
export const generatedDependencyVersions = {
  zod: '4.4.3',
  axios: '1.13.6',
  'node-fetch': '3.3.2',
  '@angular/common': '18.2.14',
  '@angular/core': '18.2.14',
  '@angular/compiler': '18.2.14',
  'bun-types': '1.3.10',
  rxjs: '7.8.2',
} as const

/**
 * Read external imports from emitted modules, retaining type-only declarations.
 * @param artifacts - Source and declaration artifacts assembled before package metadata.
 * @returns Unique external package names in deterministic order.
 */
export const emittedDependencyNames = (
  artifacts: readonly Pick<GeneratedSdkArtifactInput, 'path' | 'content'>[],
): string[] => {
  const names = new Set<string>()

  /**
   * Accept for SDK generation.
   * @param specifier - Package or module identifier resolved from the owning package.
   * @returns Completion after the synchronous state change or validation.
   */
  const accept = (specifier: string): void => {
    if (
      specifier.startsWith('.') ||
      specifier.startsWith('/') ||
      /^(node|bun):/.test(specifier)
    )
      return
    const segments = specifier.split('/')
    names.add(
      specifier.startsWith('@') ? segments.slice(0, 2).join('/') : segments[0]!,
    )
  }
  for (const artifact of artifacts) {
    if (!/\.[cm]?[jt]s$/.test(artifact.path)) continue
    const file = ts.createSourceFile(
      artifact.path,
      artifact.content,
      ts.ScriptTarget.Latest,
      true,
    )

    /**
     * Traverse nested SDK generation data using the owning operation's recursion state.
     * @param node - Compiler or model node examined at the current traversal position.
     * @returns Completion after the synchronous state change or validation.
     */
    const visit = (node: ts.Node): void => {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      )
        accept(node.moduleSpecifier.text)
      if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteral(node.argument.literal)
      )
        accept(node.argument.literal.text)
      if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) &&
            node.expression.text === 'require')) &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0])
      )
        accept(node.arguments[0].text)
      ts.forEachChild(node, visit)
    }
    visit(file)
  }
  return [...names].sort()
}

/**
 * Render package metadata from emitted imports and configured framework peer overrides.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns The `string` result.
 */
export const renderPackageJson = (
  config: Config,
  artifacts: readonly Pick<
    GeneratedSdkArtifactInput,
    'path' | 'content'
  >[] = [],
): string => {
  const metadata = config.package

  if (!metadata) {
    return ''
  }

  const structured = metadata.structure
    ? packageEntries(metadata.structure, config.outputLanguage)
    : undefined
  const flatEntrypoint =
    metadata.entrypoint === './index.ts' || !metadata.entrypoint
      ? defaultEntrypoint(config)
      : metadata.entrypoint
  const flatTypes =
    metadata.types === './index.ts' || !metadata.types
      ? defaultTypesEntrypoint(config)
      : metadata.types
  const entrypoint = structured?.entrypoint ?? flatEntrypoint
  const types = structured?.types ?? flatTypes
  const imported = emittedDependencyNames(artifacts)
  const testArtifacts = artifacts.filter((artifact) =>
    artifact.path.startsWith('tests/'),
  )
  const runtimeImports = new Set(
    emittedDependencyNames(
      artifacts.filter((artifact) => !artifact.path.startsWith('tests/')),
    ),
  )
  const developmentImports = new Set(emittedDependencyNames(testArtifacts))
  const dependencies: Record<string, string> = {}
  const devDependencies: Record<string, string> = {
    ...structured?.devDependencies,
  }
  const peerDependencies: Record<string, string> = {
    ...metadata.peerDependencies,
  }
  // The default keeps the standalone render helper compatible; assembled projects derive their actual imports.
  if (!artifacts.length) dependencies.zod = generatedDependencyVersions.zod
  for (const name of imported) {
    if (
      developmentImports.has(name) &&
      !runtimeImports.has(name) &&
      name in generatedDependencyVersions
    ) {
      devDependencies[name] =
        name === '@angular/compiler'
          ? metadata.peerDependencies?.['@angular/core'] ??
            generatedDependencyVersions[name]
          : generatedDependencyVersions[
              name as keyof typeof generatedDependencyVersions
            ]
      continue
    }
    if (name in peerDependencies) continue
    if (!(name in generatedDependencyVersions)) continue
    const version =
      generatedDependencyVersions[
        name as keyof typeof generatedDependencyVersions
      ]
    if (name.startsWith('@angular/') || name === 'rxjs')
      peerDependencies[name] = `^${version}`
    else dependencies[name] = version
  }
  if (testArtifacts.length)
    devDependencies['bun-types'] = generatedDependencyVersions['bun-types']
  if (imported.some((name) => name.startsWith('@angular/')))
    peerDependencies['@angular/core'] ??=
      `^${generatedDependencyVersions['@angular/core']}`
  const packageJson = {
    name: packageNameFromConfig(config),
    version: metadata.version ?? '0.0.0',
    private: structured ? true : metadata.private ?? true,
    type: metadata.type ?? 'module',
    ...(metadata.description ? { description: metadata.description } : {}),
    ...(metadata.license ? { license: metadata.license } : {}),
    ...(Object.keys(structured?.scripts ?? {}).length
      ? { scripts: structured?.scripts }
      : {}),
    main: entrypoint,
    module: entrypoint,
    types,
    files: structured?.files ?? getPackageFiles(config, metadata),
    exports: {
      '.': {
        types,
        import: entrypoint,
        default: entrypoint,
      },
      ...structured?.exports,
    },
    dependencies,
    ...(Object.keys(devDependencies).length ? { devDependencies } : {}),
    ...(Object.keys(peerDependencies).length ? { peerDependencies } : {}),
    ...(metadata.publishConfig
      ? { publishConfig: metadata.publishConfig }
      : {}),
    sideEffects: false,
  }

  return `${JSON.stringify(packageJson, null, 2)}\n`
}
