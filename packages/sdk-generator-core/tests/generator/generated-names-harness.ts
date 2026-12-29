/**
 * Harness for the naming specs. It runs the real generator over a fixture
 * under `tests/fixtures/openapi` in dry-run mode (nothing is written, and the
 * generator validates every file it produced) and reads names back from the
 * generated text: the identifiers a file declares, the identifiers it imports
 * or re-exports from a sibling file, and the ones a barrel lists twice. The
 * specs use these to assert that every import has a matching declaration,
 * which per-file validation cannot see.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { ConfigurationService } from '@specemit/sdk-generator-config'
import { createClientEffect, GeneratorLive } from '../../src/index'
import type {
  FixtureOptions,
  GeneratedFile,
  ModuleReference,
} from './generated-names-harness.types'

/** Rendering owns its compiler, templates and per-invocation configuration. */
export const rendering = Layer.merge(GeneratorLive, ConfigurationService.layer)

/**
 * Read one fixture contract.
 * @param name - File name under `tests/fixtures/openapi`.
 * @param reversePaths - Whether to list the paths in the opposite order.
 * @returns The parsed document, with its `paths` reversed when asked; nothing else changes.
 */
const fixtureDocument = (name: string, reversePaths: boolean) => {
  const document = JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`../fixtures/openapi/${name}`, import.meta.url)),
      'utf8',
    ),
  )
  return reversePaths
    ? {
        ...document,
        paths: Object.fromEntries(Object.entries(document.paths).reverse()),
      }
    : document
}

/**
 * Generate the SDK for one fixture contract without writing files.
 * @param name - File name under `tests/fixtures/openapi`.
 * @param options - Generator options the spec sets, and whether to reverse the document's paths; none by default, which leaves every option at its default.
 * @returns A lazy Effect yielding the generated files and the generator's issues; it fails with the generator's typed error when generation is rejected.
 */
export const generateFixture = (
  name: string,
  { reversePaths = false, ...options }: FixtureOptions = {},
) =>
  Effect.suspend(() =>
    createClientEffect({
      input: fixtureDocument(name, reversePaths),
      output: 'generated-names',
      dryRun: true,
      ...options,
    }),
  ).pipe(
    Effect.map(([client]) => ({
      issues: client?.issues ?? [],
      files: (client?.generatedArtifacts ?? []).map(
        (artifact): GeneratedFile => ({
          path: artifact.path,
          content: String(artifact.content),
        }),
      ),
    })),
  )

/**
 * Find one generated file.
 * @param files - Files of one generated SDK.
 * @param filePath - Path relative to the SDK root.
 * @returns The file's text, or an empty string when the SDK has no such file.
 */
export const contentOf = (
  files: readonly GeneratedFile[],
  filePath: string,
): string => files.find((file) => file.path === filePath)?.content ?? ''

/**
 * List the identifiers a file declares and exports.
 * @param content - Text of one generated file.
 * @returns Names of exported types, interfaces, classes and constants, in source order.
 */
export const declaredNames = (content: string): string[] =>
  [
    ...content.matchAll(
      /^export (?:declare )?(?:type|interface|class|const) ([A-Za-z_$][\w$]*)/gm,
    ),
  ].map((match) => match[1] ?? '')

/**
 * List the names a file imports or re-exports by name from sibling files.
 * @param file - Generated file whose relative module specifiers are resolved against its own folder.
 * @returns One entry per name in an `import { … } from './x'` or `export { … } from './x'` clause, with the target file path; package imports are left out.
 */
export const moduleReferences = (file: GeneratedFile): ModuleReference[] =>
  [
    ...file.content.matchAll(
      /^(?:import|export)(?: type)? \{([^}]*)\} from ['"](\.[^'"]*)['"]/gm,
    ),
  ].flatMap((match) => {
    const target = `${path.posix.join(path.posix.dirname(file.path), match[2] ?? '')}.ts`
    return (match[1] ?? '')
      .split(',')
      .map((name) => name.replace(/^\s*type\s+/, '').trim())
      .filter((name) => name.length > 0)
      .map((name) => ({ name, target }))
  })

/**
 * List the names a barrel re-exports by name.
 * @param file - Generated barrel file.
 * @returns Names of its `export { … } from './x'` clauses, in source order; names it only imports are left out.
 */
export const reExportedNames = (file: GeneratedFile): string[] =>
  moduleReferences({
    path: file.path,
    content: file.content
      .split('\n')
      .filter((line) => line.startsWith('export'))
      .join('\n'),
  }).map(({ name }) => name)

/**
 * List references that no generated file satisfies.
 * @param files - Files of one generated SDK.
 * @param filePath - File whose imports and re-exports are checked.
 * @returns `name <- target` for every name referenced from a `.types.ts` file that the file does not declare; empty when all resolve. Other targets (the client, resource classes) are not checked: their names do not derive from operations.
 */
export const unresolvedReferences = (
  files: readonly GeneratedFile[],
  filePath: string,
): string[] =>
  moduleReferences({ path: filePath, content: contentOf(files, filePath) })
    .filter(
      ({ name, target }) =>
        target.endsWith('.types.ts') &&
        !declaredNames(contentOf(files, target)).includes(name),
    )
    .map(({ name, target }) => `${name} <- ${target}`)

/**
 * List names that occur more than once.
 * @param names - Identifiers a barrel exports or a file declares.
 * @returns Each repeated name once, in first-seen order.
 */
export const repeated = (names: readonly string[]): string[] => [
  ...new Set(names.filter((name, index) => names.indexOf(name) !== index)),
]
