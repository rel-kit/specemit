import type { ImportExportItem } from './module.types'
import ts from 'typescript'

import { addLeadingJSDocComment, type Comments, ots } from './compiler.utils'

/**
 * Construct an export-all declaration for a module specifier.
 * @param options - Module specifier emitted without path resolution.
 * @returns An export-all node.
 */
export const createExportAllDeclaration = ({
  module,
}: {
  /**
   * Module specifier emitted without filesystem resolution.
   */
  module: string
}): ts.ExportDeclaration => {
  const statement = ts.factory.createExportDeclaration(
    undefined,
    false,
    undefined,
    ots.string(module),
  )
  return statement
}

/**
 * Construct named exports, preserving aliases and type-only flags.
 * @param options - Exported symbols in caller order and their source module.
 * @returns An export node; all-type exports use a declaration-level type flag.
 */
export const createNamedExportDeclarations = ({
  exports,
  module,
}: {
  /**
   * Ordered exported symbols, including aliases and type-only flags.
   */
  exports: Array<ImportExportItem> | ImportExportItem

  /**
   * Module specifier emitted without filesystem resolution.
   */
  module: string
}): ts.ExportDeclaration => {
  const exportedTypes = Array.isArray(exports) ? exports : [exports]

  // Use a declaration-level type flag only when every exported symbol is a type.
  const hasNonTypeExport = exportedTypes.some(
    (item) => typeof item !== 'object' || !item.asType,
  )

  const elements = exportedTypes.map((name) => {
    const item = typeof name === 'string' ? { name } : name
    return ots.export({
      alias: item.alias,
      asType: hasNonTypeExport && item.asType,
      name: item.name,
    })
  })
  const exportClause = ts.factory.createNamedExports(elements)
  const moduleSpecifier = ots.string(module)
  const statement = ts.factory.createExportDeclaration(
    undefined,
    !hasNonTypeExport,
    exportClause,
    moduleSpecifier,
  )
  return statement
}

/**
 * Construct an exported const with an optional type or const assertion.
 * @param options - Symbol, initializer, optional declared type, assertion policy and JSDoc.
 * @returns A const statement retaining the supplied expression by identity.
 */
export const createExportConstVariable = ({
  comment,
  constAssertion = false,
  expression,
  name,
  typeName,
}: {
  /**
   * Leading JSDoc lines; absent or empty input emits no comment.
   */
  comment?: Comments

  /**
   * Append an as const assertion to the initializer when true.
   */
  constAssertion?: boolean

  /**
   * Expression inserted directly into the generated AST.
   */
  expression: ts.Expression

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

  /**
   * Optional named type annotation for the exported const.
   */
  typeName?: string
}): ts.VariableStatement => {
  const initializer = constAssertion
    ? ts.factory.createAsExpression(
        expression,
        ts.factory.createTypeReferenceNode('const'),
      )
    : expression
  const declaration = ts.factory.createVariableDeclaration(
    ts.factory.createIdentifier(name),
    undefined,
    typeName ? ts.factory.createTypeReferenceNode(typeName) : undefined,
    initializer,
  )
  const statement = ts.factory.createVariableStatement(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createVariableDeclarationList([declaration], ts.NodeFlags.Const),
  )
  if (comment) {
    addLeadingJSDocComment(statement, comment)
  }
  return statement
}

/**
 * Construct named imports, preserving aliases and type-only flags.
 * @param options - Imported symbols in caller order and their source module.
 * @returns An import node; mixed imports mark individual type specifiers.
 */
export const createNamedImportDeclarations = ({
  imports,
  module,
}: {
  /**
   * Ordered imported symbols, including aliases and type-only flags.
   */
  imports: Array<ImportExportItem> | ImportExportItem

  /**
   * Module specifier emitted without filesystem resolution.
   */
  module: string
}): ts.ImportDeclaration => {
  const importedTypes = Array.isArray(imports) ? imports : [imports]

  // Mixed imports need individual type flags; all-type imports use the clause flag.
  const hasNonTypeImport = importedTypes.some(
    (item) => typeof item !== 'object' || !item.asType,
  )

  const elements = importedTypes.map((name) => {
    const item = typeof name === 'string' ? { name } : name
    return ots.import({
      alias: item.alias,
      asType: hasNonTypeImport && item.asType,
      name: item.name,
    })
  })
  const namedBindings = ts.factory.createNamedImports(elements)
  const importClause = ts.factory.createImportClause(
    !hasNonTypeImport,
    undefined,
    namedBindings,
  )
  const moduleSpecifier = ots.string(module)
  const statement = ts.factory.createImportDeclaration(
    undefined,
    importClause,
    moduleSpecifier,
  )
  return statement
}
