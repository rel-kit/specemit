/** Pure node factories and synthetic JSDoc attachment; no service or runtime acquisition. */
import ts from 'typescript'
import type { ImportExportItemObject, Comments } from './utils.types'
export type { ImportExportItemObject, Comments } from './utils.types'

import { printTypeScriptNode } from './compiler-syntax'
import { unescapeName } from '../../utils/core/escape'

/**
 * Shorthand helpers reduce repetition around basic TypeScript
 * factory functions.
 */
export const ots = {
  /**
   * Create a boolean expression based on value.
   * @param value - Boolean encoded by the generated expression.
   * @returns The corresponding true or false literal node.
   */
  boolean: (value: boolean) =>
    value ? ts.factory.createTrue() : ts.factory.createFalse(),

  /**
   * Construct an export specifier, retaining aliases and a per-symbol type flag.
   * @param options - Original name, optional exported alias and type-only policy.
   * @returns The export specifier without resolving its symbol.
   */
  export: ({ alias, asType = false, name }: ImportExportItemObject) => {
    const nameNode = ts.factory.createIdentifier(name)
    if (alias) {
      const aliasNode = ts.factory.createIdentifier(alias)
      return ts.factory.createExportSpecifier(asType, nameNode, aliasNode)
    }
    return ts.factory.createExportSpecifier(asType, undefined, nameNode)
  },

  /**
   * Construct an import specifier, retaining aliases and a per-symbol type flag.
   * @param options - Imported name, optional local alias and type-only policy.
   * @returns The import specifier without resolving its symbol.
   */
  import: ({ alias, asType = false, name }: ImportExportItemObject) => {
    const nameNode = ts.factory.createIdentifier(name)
    if (alias) {
      const aliasNode = ts.factory.createIdentifier(alias)
      return ts.factory.createImportSpecifier(asType, nameNode, aliasNode)
    }
    return ts.factory.createImportSpecifier(asType, undefined, nameNode)
  },

  /**
   * Create a numeric expression, handling negative numbers.
   * @param value - Numeric literal value; negative values require a unary minus node.
   * @returns A numeric literal or its unary-minus expression.
   */
  number: (value: number) => {
    if (value < 0) {
      return ts.factory.createPrefixUnaryExpression(
        ts.SyntaxKind.MinusToken,
        ts.factory.createNumericLiteral(Math.abs(value)),
      )
    }
    return ts.factory.createNumericLiteral(value)
  },

  /**
   * Create a string literal. This handles strings that start with '`' or "'".
   * @param value - String text encoded using the existing quote/template-literal policy.
   * @param unescape - Decode generator name escaping first; defaults to false.
   * @returns A string literal or the synthetic identifier used for template text.
   */
  string: (value: string, unescape = false) => {
    let text = value
    if (unescape) {
      text = unescapeName(text)
    }
    const hasBothQuotes = text.includes("'") && text.includes('"')
    const hasNewlines = text.includes('\n')
    const hasUnescapedBackticks = text.startsWith('`')
    const isBacktickEscaped = text.startsWith('\\`') && text.endsWith('\\`')
    if (
      (hasNewlines || hasBothQuotes || hasUnescapedBackticks) &&
      !isBacktickEscaped
    ) {
      text = `\`${text.replace(/(?<!\\)`/g, '\\`').replace(/\${/g, '\\${')}\``
    }
    if (text.startsWith('`')) {
      return ts.factory.createIdentifier(text)
    }
    return ts.factory.createStringLiteral(text, !text.includes("'"))
  },
}

/**
 * Narrow a value by excluding undefined.
 * @typeParam T - Defined value type retained by the guard.
 * @param value - Value examined without conversion.
 * @returns True for every defined value, including null.
 */
export const isType = <T>(value: T | undefined): value is T =>
  value !== undefined

/**
 * Attach synthetic leading JSDoc to an owned node.
 * @param node - Node mutated with a synthetic leading comment.
 * @param text - Lines; false, null, undefined and empty lines are omitted.
 * @returns Completion after attachment; no comment is added when every line is empty.
 */
export const addLeadingJSDocComment = (node: ts.Node, text: Comments) => {
  const comments = text.filter(Boolean)
  if (!comments.length) {
    return
  }

  const jsdocTexts = comments.map((c, l) =>
    ts.factory.createJSDocText(`${c}${l !== comments.length ? '\n' : ''}`),
  )
  const jsdoc = ts.factory.createJSDocComment(
    ts.factory.createNodeArray(jsdocTexts),
  )
  const cleanedJsdoc = printTypeScriptNode({ node: jsdoc, unescape: true })
    .replace('/*', '')
    .replace('*  */', '')

  ts.addSyntheticLeadingComment(
    node,
    ts.SyntaxKind.MultiLineCommentTrivia,
    cleanedJsdoc,
    true,
  )
}
