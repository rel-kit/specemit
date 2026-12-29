/**
 * Type-checks generated TypeScript text in process, for specs that must prove
 * a generated type compiles and not only that it prints a certain way. The
 * text is given to the real compiler as one in-memory file under `strict`,
 * beside the standard library read from disk; nothing is written. Imports are
 * not resolved, so callers pass declarations that stand on their own (see
 * `objectTypes`). Synchronous, and the first call loads the library files.
 */
import ts from 'typescript'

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
