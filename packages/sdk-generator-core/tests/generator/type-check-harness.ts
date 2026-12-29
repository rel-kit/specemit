/**
 * Type-checks generated TypeScript text in process, for specs that must prove
 * a generated type compiles and not only that it prints a certain way. The
 * text is given to the real compiler as one in-memory file under `strict`,
 * beside the standard library read from disk; nothing is written. Imports are
 * not resolved, so callers pass declarations that stand on their own (see
 * `objectTypes`). `projectTypeErrors` checks a whole generated SDK instead:
 * its files are served from memory under a folder of this package, so their
 * relative imports resolve to each other and package imports (`zod`) to the
 * installed dependencies. Synchronous, and the first call loads the library
 * files.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import type { GeneratedFile } from './generated-names-harness.types'

/** Name of the in-memory file the declarations are checked as. */
const virtualFile = '/generated-types.ts'

/**
 * Collect the object type aliases of a generated types file.
 * @param content - Text of a `.types.ts` file.
 * @returns Every `export type Name = { … };` block, joined; aliases built from imports, such as `z.input<…>`, are left out.
 */
export const objectTypes = (content: string): string =>
  [...content.matchAll(/^export type \w+ = \{\n[\s\S]*?^\};/gm)]
    .map((match) => match[0])
    .join('\n')

/**
 * Type-check declarations with the real compiler.
 * @param source - TypeScript text without imports.
 * @returns One `TS<code>: <message>` line per syntactic or semantic error; empty when the text compiles.
 */
export const typeErrors = (source: string): string[] => {
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    types: [],
  }
  const host = ts.createCompilerHost(options)
  const readDisk = host.getSourceFile.bind(host)
  host.getSourceFile = (fileName, languageVersion) =>
    fileName === virtualFile
      ? ts.createSourceFile(fileName, source, languageVersion)
      : readDisk(fileName, languageVersion)
  const program = ts.createProgram([virtualFile], options, host)
  const file = program.getSourceFile(virtualFile)
  return [
    ...program.getSyntacticDiagnostics(file),
    ...program.getSemanticDiagnostics(file),
  ].map(
    (diagnostic) =>
      `TS${diagnostic.code}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`,
  )
}

/** Folder the files of a generated SDK are pretended to live in; never created. */
const virtualRoot = fileURLToPath(
  new URL('./__virtual-sdk__/', import.meta.url),
)

/**
 * Type-check a whole generated SDK with the real compiler.
 * @param files - Generated files with paths relative to the SDK root; only `.ts` files are checked.
 * @returns One `<path> TS<code>: <message>` line per syntactic or semantic error in the generated files; empty when the SDK compiles.
 */
export const projectTypeErrors = (
  files: readonly GeneratedFile[],
): string[] => {
  const sources = new Map(
    files
      .filter((file) => file.path.endsWith('.ts'))
      .map((file) => [path.join(virtualRoot, file.path), file.content]),
  )
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: [],
  }
  const host = ts.createCompilerHost(options)
  const readDisk = host.getSourceFile.bind(host)
  const diskExists = host.fileExists.bind(host)
  const diskRead = host.readFile.bind(host)
  const diskDirectory = host.directoryExists?.bind(host)
  host.fileExists = (name) => sources.has(name) || diskExists(name)
  // Module resolution asks for the folder first; the virtual one is not on disk.
  host.directoryExists = (name) =>
    name.startsWith(virtualRoot.replace(/\/$/, '')) ||
    (diskDirectory?.(name) ?? false)
  host.readFile = (name) => sources.get(name) ?? diskRead(name)
  host.getSourceFile = (name, languageVersion) => {
    const text = sources.get(name)
    return text === undefined
      ? readDisk(name, languageVersion)
      : ts.createSourceFile(name, text, languageVersion)
  }
  const program = ts.createProgram([...sources.keys()], options, host)
  return ts
    .getPreEmitDiagnostics(program)
    .filter((diagnostic) => sources.has(diagnostic.file?.fileName ?? ''))
    .map(
      (diagnostic) =>
        `${path.relative(virtualRoot, diagnostic.file?.fileName ?? '')} TS${diagnostic.code}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`,
    )
}
