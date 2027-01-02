/**
 * Reads and replaces the module specifiers of generated TypeScript. Only import
 * and export declarations count, found with the TypeScript parser, so text that
 * looks like an import in a string or comment (an API description, for example)
 * is never touched. Pure and synchronous.
 */
import ts from 'typescript'

/**
 * Find the specifiers of a file's import and export declarations.
 * @param content - TypeScript source.
 * @returns The string literal nodes in source order.
 */
const specifierNodes = (content: string): readonly ts.StringLiteral[] =>
  ts
    .createSourceFile('module.ts', content, ts.ScriptTarget.Latest, true)
    .statements.flatMap((statement) =>
      (ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement)) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
        ? [statement.moduleSpecifier]
        : [],
    )

/**
 * List what a file imports and re-exports from.
 * @param content - TypeScript source.
 * @returns Module specifiers in source order, with repeats.
 */
export const moduleSpecifiers = (content: string): readonly string[] =>
  specifierNodes(content).map(({ text }) => text)

/**
 * Replace the module specifiers of a file.
 * @param content - TypeScript source.
 * @param rename - Gives the new specifier for an existing one.
 * @returns The source with its specifiers replaced; quotes and everything else stay.
 */
export const renameModuleSpecifiers = (
  content: string,
  rename: (specifier: string) => string,
): string =>
  specifierNodes(content).reduceRight(
    (text, node) =>
      `${text.slice(0, node.getStart() + 1)}${rename(node.text)}${text.slice(node.getEnd() - 1)}`,
    content,
  )
