/**
 * Harness for the package structure specs. It generates the Petstore SDK in
 * memory and reads the result the way its users do: relative imports by file,
 * Markdown links by file, and MDX links as Fumadocs routes, where a folder in
 * parentheses and the extension are not part of the address.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import { generateFixture } from './generated-names-harness'
import type { FixtureOptions } from './generated-names-harness.types'
import type { Files } from './package-structure-harness.types'

/** Petstore contract of the generator package, seen from the fixture folder of this one. */
const petstore = '../../../../sdk-generator/fixtures/petstore-v3.json'

/**
 * Generate an SDK without writing it.
 * @param fixture - Contract, relative to the fixture folder.
 * @param options - Generator options of the spec.
 * @returns A lazy Effect yielding the files by path; needs the `rendering` Layer.
 */
export const generateFiles = (fixture: string, options: FixtureOptions) =>
  generateFixture(fixture, options).pipe(
    Effect.map(
      ({ files }): Files =>
        new Map(files.map((file) => [file.path, file.content])),
    ),
  )

/**
 * Generate the Petstore SDK without writing it.
 * @param options - Generator options of the spec.
 * @returns A lazy Effect yielding the files by path; needs the `rendering` Layer.
 */
export const generatePetstore = (options: FixtureOptions) =>
  generateFiles(petstore, options)

/**
 * Parse the package's manifest.
 * @param files - Generated files.
 * @returns The value of `package.json`.
 */
export const manifestOf = (files: Files) =>
  JSON.parse(files.get('package.json') ?? '{}')

/**
 * List relative imports of source files that lead to no generated file.
 * @param files - Generated files.
 * @returns `<file> -> <specifier>` per import; empty when all resolve.
 */
export const unresolvedImports = (files: Files): string[] =>
  [...files]
    .filter(([name]) => /\.[jt]s$/.test(name))
    .flatMap(([name, content]) =>
      [...content.matchAll(/^(?:import|export|\}).*from ['"](\.[^'"]*)['"]/gm)]
        .map((match) => match[1] ?? '')
        .filter((specifier) => {
          const target = path.posix.join(path.posix.dirname(name), specifier)
          return !['', '.ts', '/index.ts'].some((end) =>
            files.has(target + end),
          )
        })
        .map((specifier) => `${name} -> ${specifier}`),
    )

/**
 * List relative links of Markdown and MDX pages that lead nowhere.
 * @param files - Generated files.
 * @returns `<page> -> <target>` per link; empty when all resolve.
 */
export const brokenLinks = (files: Files): string[] => {
  const routes = new Set(
    [...files.keys()]
      .filter((name) => name.endsWith('.mdx'))
      .map((name) => name.replace(/\([^)]*\)\//g, '').replace(/\.mdx$/, '')),
  )
  return [...files]
    .filter(([name]) => /\.mdx?$/.test(name))
    .flatMap(([name, content]) =>
      [...content.matchAll(/\]\((?!https?:|mailto:|[#/])([^)#\s]+)[^)]*\)/g)]
        .map((match) => match[1] ?? '')
        .filter((target) => {
          const file = path.posix.join(path.posix.dirname(name), target)
          return !(name.endsWith('.mdx') ? routes : files).has(file)
        })
        .map((target) => `${name} -> ${target}`),
    )
}

/**
 * List what the examples of the pages import the SDK from.
 * @param files - Generated files.
 * @returns Each module specifier of an `import … from` line once.
 */
export const entryImports = (files: Files): string[] => [
  ...new Set(
    [...files]
      .filter(([name]) => /\.mdx?$/.test(name))
      .flatMap(([, content]) =>
        [...content.matchAll(/import [^\n]* from ['"]([^'"]+)['"]/g)].map(
          (match) => match[1] ?? '',
        ),
      ),
  ),
]
