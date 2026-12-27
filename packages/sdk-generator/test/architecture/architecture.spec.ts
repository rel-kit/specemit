import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

import { describe, expect, it } from 'bun:test'
import ts from 'typescript'

import { createClient } from '../../src'
import {
  positiveParityEntries,
  withParityTempDir,
} from '../parity/parityRunner'

/**
 * Package root used by regression verification.
 */
const packageRoot = path.resolve(import.meta.dir, '../..')

/**
 * Packages root used by regression verification.
 */
const packagesRoot = path.resolve(packageRoot, '..')

/**
 * Workspaces used by regression verification.
 */
const workspaces = [
  'sdk-generator',
  'sdk-generator-shared',
  'sdk-generator-config',
  'sdk-generator-core',
  'sdk-generator-specification',
  'sdk-generator-postman',
  'sdk-generator-mcp',
  'sdk-generator-scalar',
  'sdk-generator-templates',
]

/**
 * Source roots for regression verification.
 */
const sourceRoots = workspaces.map((name) =>
  path.join(packagesRoot, name, 'src'),
)

/**
 * Known domain edges used by regression verification.
 */
const knownDomainEdges = [
  'sdk-generator->sdk-generator-core',
  'sdk-generator->sdk-generator-shared',
  'sdk-generator->sdk-generator-specification',
  'sdk-generator->sdk-generator-postman',
  'sdk-generator->sdk-generator-mcp',
  'sdk-generator->sdk-generator-scalar',
  'sdk-generator-core->sdk-generator-shared',
  'sdk-generator-core->sdk-generator-config',
  'sdk-generator-core->sdk-generator-templates',
  'sdk-generator-config->sdk-generator-shared',
  'sdk-generator-specification->sdk-generator-shared',
  'sdk-generator-postman->sdk-generator-shared',
  'sdk-generator-postman->sdk-generator-specification',
  'sdk-generator-mcp->sdk-generator-shared',
  'sdk-generator-mcp->sdk-generator-core',
  'sdk-generator-scalar->sdk-generator-shared',
].sort()

/**
 * Known domain cycles used by regression verification.
 */
const knownDomainCycles: string[][] = []

/**
 * Known global config files used by regression verification.
 */
const knownGlobalConfigFiles: string[] = []
// These are source identity/input and executable adapters. Domain workflows use the provided capabilities.
/**
 * Known runtime effect files used by regression verification.
 */
const knownRuntimeEffectFiles = [
  'sdk-generator-shared/src/dependencies.node.ts',
  'sdk-generator-shared/src/generator/artifact-workflows/manifest.ts',
  'sdk-generator-mcp/src/generator/artifact-workflows/mcp.ts',
  'sdk-generator-scalar/src/generator/artifact-workflows/scalar.ts',
  'sdk-generator-templates/src/typescript/register.ts',
].sort()

/**
 * Known console call files used by regression verification.
 */
const knownConsoleCallFiles: string[] = []

/**
 * Known retry or cache files used by regression verification.
 */
const knownRetryOrCacheFiles = [
  'sdk-generator-core/src/generator/effect-core/TemplatePackService.ts',
  'sdk-generator-mcp/src/generator/artifact-workflows/mcp.ts',
  'sdk-generator-scalar/src/generator/artifact-workflows/scalar.ts',
].sort()

/**
 * Select authored implementation files for dependency and runtime-boundary analysis.
 * @param filePath - Filesystem path of the source or artifact handled by this operation.
 * @returns True for implementation TypeScript, excluding declaration and test files.
 */
const isSourceFile = (filePath: string): boolean =>
  filePath.endsWith('.ts') &&
  !filePath.endsWith('.spec.ts') &&
  !filePath.endsWith('.test.ts') &&
  !filePath.endsWith('.d.ts')

/**
 * Enumerate implementation sources recursively while skipping generated output and legacy test directories.
 * @param root - Owning source or output root for path resolution.
 * @returns Absolute source paths in filesystem traversal order; rejects on unreadable directories.
 */
const walk = async (root: string): Promise<string[]> => {
  const files: string[] = []

  for (const name of await readdir(root)) {
    if (
      name === '__generated__' ||
      name === '__tests__' ||
      name === 'generated' ||
      name === 'node_modules'
    ) {
      continue
    }

    const absolutePath = path.join(root, name)
    const stats = await stat(absolutePath)
    if (stats.isDirectory()) {
      files.push(...(await walk(absolutePath)))
      continue
    }

    if (isSourceFile(absolutePath)) {
      files.push(absolutePath)
    }
  }

  return files
}

/**
 * Source files used by regression verification.
 */
const sourceFiles = (
  await Promise.all(
    sourceRoots.map(async (sourceRoot) => {
      const absolutePath = sourceRoot
      const stats = await stat(absolutePath).catch(() => undefined)
      if (!stats) {
        return []
      }

      return stats.isDirectory() ? await walk(absolutePath) : [absolutePath]
    }),
  )
).flat()

/**
 * Convert an implementation path into a stable workspace-relative label.
 * @param filePath - Filesystem path of the source or artifact handled by this operation.
 * @returns A slash-separated path relative to the packages directory.
 */
const relative = (filePath: string): string =>
  path.relative(packagesRoot, filePath).replace(/\\/g, '/')

/**
 * Identify the owning workspace from an implementation path.
 * @param filePath - Filesystem path of the source or artifact handled by this operation.
 * @returns The first segment of the workspace-relative source path.
 */
const ownerOf = (filePath: string): string => relative(filePath).split('/')[0]!

/**
 * Read a complete implementation file and construct its TypeScript syntax tree.
 * @param filePath - Filesystem path of the source or artifact handled by this operation.
 * @returns A syntax tree with parent links; rejects on source read failures.
 */
const parseFile = async (filePath: string): Promise<ts.SourceFile> =>
  ts.createSourceFile(
    filePath,
    await readFile(filePath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )

/**
 * Recognize imports containing only type bindings.
 * @param node - Compiler or model node examined at the current traversal position.
 * @returns True for an `import type` clause or named bindings that are all type-only.
 */
const isTypeOnlyImport = (node: ts.ImportDeclaration): boolean => {
  const clause = node.importClause
  if (!clause) {
    return false
  }

  if (clause.isTypeOnly) {
    return true
  }

  if (!clause.namedBindings || !ts.isNamedImports(clause.namedBindings)) {
    return false
  }

  return clause.namedBindings.elements.every((element) => element.isTypeOnly)
}

/**
 * Resolve a relative or first-party import to an inventoried implementation file.
 * @param filePath - Filesystem path of the source or artifact handled by this operation.
 * @param specifier - Package or module identifier resolved from the owning package.
 * @returns An absolute inventoried source path, or undefined for external and unresolved imports.
 */
const resolveImport = (
  filePath: string,
  specifier: string,
): string | undefined => {
  let base: string
  if (specifier.startsWith('@specemit/')) {
    const [, workspace, ...leaf] = specifier.split('/')
    if (!workspace || !workspaces.includes(workspace)) return undefined
    base = path.join(
      packagesRoot,
      workspace,
      'src',
      leaf.length ? leaf.join('/') : 'index',
    )
  } else if (specifier.startsWith('.'))
    base = path.resolve(path.dirname(filePath), specifier)
  else return undefined

  const candidates = [base, `${base}.ts`, path.join(base, 'index.ts')]
  return candidates.find((candidate) => sourceFiles.includes(candidate))
}

/**
 * Collect inter-workspace import and export dependencies, including type-only declarations.
 * @returns Sorted unique `owner->owner` edges; rejects if a source file cannot be read.
 */
const domainEdges = async () =>
  [
    ...new Set(
      (
        await Promise.all(
          sourceFiles.map(async (filePath) => {
            const source = await parseFile(filePath)
            return source.statements.flatMap((statement) => {
              if (
                !(
                  ts.isImportDeclaration(statement) ||
                  ts.isExportDeclaration(statement)
                ) ||
                !statement.moduleSpecifier ||
                !ts.isStringLiteral(statement.moduleSpecifier)
              ) {
                return []
              }

              const target = resolveImport(
                filePath,
                statement.moduleSpecifier.text,
              )
              if (!target) {
                return []
              }

              const from = ownerOf(filePath)
              const to = ownerOf(target)
              return from === to ? [] : [`${from}->${to}`]
            })
          }),
        )
      ).flat(),
    ),
  ].sort()

/**
 * Detect reciprocal dependencies between workspace pairs.
 * @param edges - Directed workspace dependencies collected from source imports and exports.
 * @returns Sorted two-workspace cycles; the exact expected-edge assertion separately fixes the complete acyclic graph.
 */
const domainCycles = (edges: readonly string[]) => {
  const graph = new Map<string, Set<string>>()
  for (const edge of edges) {
    const [from, to] = edge.split('->')
    if (!from || !to) {
      continue
    }

    const targets = graph.get(from) ?? new Set<string>()
    targets.add(to)
    graph.set(from, targets)
  }

  const cycles: string[][] = []
  for (const [from, targets] of graph) {
    for (const target of targets) {
      if (graph.get(target)?.has(from) && from < target) {
        cycles.push([from, target])
      }
    }
  }

  return cycles.sort(([left], [right]) => left.localeCompare(right))
}

/**
 * Select implementation files whose syntax trees match an architecture predicate.
 * @param matches - Pure predicate examining one parsed source tree.
 * @returns Sorted workspace-relative matching paths; source read errors reject the Promise.
 */
const filesMatching = async (
  matches: (source: ts.SourceFile) => boolean,
): Promise<string[]> => {
  const files: string[] = []

  for (const filePath of sourceFiles) {
    if (matches(await parseFile(filePath))) {
      files.push(relative(filePath))
    }
  }

  return files.sort()
}

/**
 * Find a prohibited or restricted identifier anywhere in a source tree.
 * @param source - Source data or source identity consumed by this operation.
 * @param names - Proposed names used for deterministic public identity allocation.
 * @returns True after the first matching identifier, otherwise false.
 */
const hasIdentifier = (
  source: ts.SourceFile,
  names: ReadonlySet<string>,
): boolean => {
  let found = false

  /**
   * Traverse nested regression verification data using the owning operation's recursion state.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (node: ts.Node): void => {
    if (found) {
      return
    }

    if (ts.isIdentifier(node) && names.has(node.text)) {
      found = true
      return
    }

    ts.forEachChild(node, visit)
  }

  visit(source)
  return found
}

/**
 * Detect imports or declarations of the removed global configuration accessor names.
 * @param source - Source data or source identity consumed by this operation.
 * @returns True for `getConfig` or `setConfig` imports, variables or named functions.
 */
const hasGlobalConfigSingletonSymbol = (source: ts.SourceFile): boolean => {
  const names = new Set(['getConfig', 'setConfig'])
  let found = false

  /**
   * Traverse nested regression verification data using the owning operation's recursion state.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (node: ts.Node): void => {
    if (found) {
      return
    }

    if (
      ts.isImportSpecifier(node) &&
      ts.isIdentifier(node.name) &&
      names.has(node.name.text)
    ) {
      found = true
      return
    }

    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      names.has(node.name.text)
    ) {
      found = true
      return
    }

    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      names.has(node.name.text)
    ) {
      found = true
      return
    }

    ts.forEachChild(node, visit)
  }

  visit(source)
  return found
}

/**
 * Detect direct filesystem/process imports that must stay at reviewed runtime adapters.
 * @param source - Source data or source identity consumed by this operation.
 * @returns True for direct Node filesystem/process imports, cross-spawn or a spawnSync identifier.
 */

const hasRuntimeFilesystemOrProcessEffect = (
  source: ts.SourceFile,
): boolean => {
  let found = false

  /**
   * Traverse nested regression verification data using the owning operation's recursion state.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (node: ts.Node): void => {
    if (found) {
      return
    }

    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      [
        'node:child_process',
        'node:fs',
        'node:fs/promises',
        'cross-spawn',
      ].includes(node.moduleSpecifier.text)
    ) {
      found = true
      return
    }

    if (ts.isIdentifier(node) && node.text === 'spawnSync') {
      found = true
      return
    }

    ts.forEachChild(node, visit)
  }

  visit(source)
  return found
}

/**
 * Find Effect execution outside the reviewed Promise and executable boundaries.
 * @returns Restricted implementation paths containing runPromise/runSync after excluding declared compatibility adapters.
 */
const lowerLayerRuntimeExecutionFiles = async (): Promise<string[]> =>
  (
    await filesMatching((source) =>
      hasIdentifier(source, new Set(['runPromise', 'runSync'])),
    )
  ).filter(
    (file) =>
      ![
        'sdk-generator-core/src/index.ts',
        'sdk-generator-config/src/index.ts',
        // The reviewed legacy compiler facade executes in-memory parsing and
        // printing synchronously; it owns no runtime, filesystem or background work.
        'sdk-generator-core/src/generator/compiler/compiler.compatibility.ts',
        'sdk-generator-core/src/generator/artifact-workflows/verification.ts',
        'sdk-generator-mcp/src/generator/artifact-workflows/mcp-runtime.ts',
      ].includes(file),
  )

/**
 * Detect direct console access in generator implementation code.
 * @param source - Source data or source identity consumed by this operation.
 * @returns True when a property access is rooted at the console identifier.
 */
const hasGeneratorOwnedConsoleCall = (source: ts.SourceFile): boolean => {
  let found = false

  /**
   * Traverse nested regression verification data using the owning operation's recursion state.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (node: ts.Node): void => {
    if (found) {
      return
    }

    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'console'
    ) {
      found = true
      return
    }

    ts.forEachChild(node, visit)
  }

  visit(source)
  return found
}

/**
 * Detect cache or retry symbols so their owning modules remain explicitly reviewed.
 * @param source - Source data or source identity consumed by this operation.
 * @returns True for Cache imports or cache/cached/retry identifiers; false otherwise.
 */
const hasRetryOrCachePolicy = (source: ts.SourceFile): boolean => {
  let found = false

  /**
   * Traverse nested regression verification data using the owning operation's recursion state.
   * @param node - Compiler or model node examined at the current traversal position.
   * @returns Completion after the synchronous state change or validation.
   */
  const visit = (node: ts.Node): void => {
    if (found) {
      return
    }

    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      node.moduleSpecifier.text === 'effect/Cache'
    ) {
      found = true
      return
    }

    if (
      ts.isIdentifier(node) &&
      ['Cache', 'cache', 'cached', 'retry'].includes(node.text)
    ) {
      found = true
      return
    }

    ts.forEachChild(node, visit)
  }

  visit(source)
  return found
}

/**
 * Locate implementation imports that reach read-only vendored repositories.
 * @returns Workspace-relative import findings; rejects when a source cannot be read.
 */
const vendoredImports = async (): Promise<string[]> =>
  (
    await Promise.all(
      sourceFiles.map(async (filePath) => {
        const source = await parseFile(filePath)
        return source.statements.flatMap((statement) => {
          if (
            !ts.isImportDeclaration(statement) ||
            !ts.isStringLiteral(statement.moduleSpecifier)
          ) {
            return []
          }

          return statement.moduleSpecifier.text.includes('/repos/') ||
            statement.moduleSpecifier.text.startsWith('repos/') ||
            statement.moduleSpecifier.text.startsWith('../repos')
            ? [`${relative(filePath)} -> ${statement.moduleSpecifier.text}`]
            : []
        })
      }),
    )
  ).flat()

/**
 * Find generated files that incorrectly import the generator's Effect runtime.
 * @param artifacts - Rendered artifacts whose paths, languages and content determine downstream metadata.
 * @returns Artifact path/import findings for direct Effect import declarations.
 */
const effectImportArtifacts = (
  artifacts: readonly {
    /**
     * Content retained by the regression verification contract.
     */
    content: string

    /**
     * Path retained by the regression verification contract.
     */
    path: string
  }[],
) =>
  artifacts.flatMap((artifact) => {
    const source = ts.createSourceFile(
      artifact.path,
      artifact.content,
      ts.ScriptTarget.Latest,
      true,
    )
    return source.statements.flatMap((statement) => {
      if (
        ts.isImportDeclaration(statement) &&
        ts.isStringLiteral(statement.moduleSpecifier) &&
        statement.moduleSpecifier.text.startsWith('effect')
      ) {
        return [`${artifact.path} -> ${statement.moduleSpecifier.text}`]
      }

      return []
    })
  })

describe('SDK generator architecture', () => {
  it('enforces the independent workspace graph without cycles, including type-only edges', async () => {
    const edges = await domainEdges()

    expect(edges).toEqual([...knownDomainEdges])
    expect(domainCycles(edges)).toEqual([...knownDomainCycles])
  })

  it('rejects process-global config and direct runtime filesystem/process effects', async () => {
    expect(await filesMatching(hasGlobalConfigSingletonSymbol)).toEqual([
      ...knownGlobalConfigFiles,
    ])
    expect(await filesMatching(hasRuntimeFilesystemOrProcessEffect)).toEqual([
      ...knownRuntimeEffectFiles,
    ])
    expect(await lowerLayerRuntimeExecutionFiles()).toEqual([])
    expect(await vendoredImports()).toEqual([])
    expect(await filesMatching(hasGeneratorOwnedConsoleCall)).toEqual([
      ...knownConsoleCallFiles,
    ])
    expect(await filesMatching(hasRetryOrCachePolicy)).toEqual([
      ...knownRetryOrCacheFiles,
    ])
  })

  it('keeps generated artifacts Effect-free', async () => {
    const entry = positiveParityEntries[1]!
    const artifacts = await withParityTempDir(
      'architecture-effect-imports',
      async (outputPath) => {
        const [client] = await createClient({
          ...entry.userConfig,
          input: path.join(packageRoot, 'fixtures', entry.fixture),
          output: {
            format: false,
            lint: false,
            path: outputPath,
          },
        })

        return client?.generatedArtifacts ?? []
      },
    )

    expect(effectImportArtifacts(artifacts)).toEqual([])
  }, 240_000)

  it('limits compiler compatibility to synchronous in-memory execution', async () => {
    const source = await parseFile(
      path.join(
        packagesRoot,
        'sdk-generator-core/src/generator/compiler/compiler.compatibility.ts',
      ),
    )
    expect(
      hasIdentifier(
        source,
        new Set([
          'runPromise',
          'runFork',
          'forkScoped',
          'forkDaemon',
          'ManagedRuntime',
        ]),
      ),
    ).toBe(false)
    expect(hasRuntimeFilesystemOrProcessEffect(source)).toBe(false)
  })
})
