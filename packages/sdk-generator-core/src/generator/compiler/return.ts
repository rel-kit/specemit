import ts from 'typescript'

import { isType } from './compiler.utils'

/**
 * Construct a return statement containing a named function call.
 * @param options - Function name, ordered expression/identifier arguments and optional type arguments.
 * @returns A return statement retaining supplied expression nodes.
 */
export const createReturnFunctionCall = ({
  args = [],
  name,
  types = [],
}: {
  /**
   * Expressions or identifier text emitted as ordered call arguments.
   */
  args: (string | ts.Expression)[]

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

  /**
   * Type inputs emitted in caller order without deduplication.
   */
  types?: string[]
}) => {
  const expression = ts.factory.createCallExpression(
    ts.factory.createIdentifier(name),
    types.map((type) => ts.factory.createTypeReferenceNode(type)),
    args
      .map((arg) =>
        typeof arg === 'string' ? ts.factory.createIdentifier(arg) : arg,
      )
      .filter(isType<ts.Identifier | ts.Expression>),
  )
  const statement = createReturnStatement({ expression })
  return statement
}

/**
 * Construct a return statement, optionally returning an expression.
 * @param options - Expression to return; omission emits a bare return.
 * @returns A return statement without cloning its expression.
 */
export const createReturnStatement = ({
  expression,
}: {
  /**
   * Expression inserted directly into the generated AST.
   */
  expression?: ts.Expression
}) => ts.factory.createReturnStatement(expression)
