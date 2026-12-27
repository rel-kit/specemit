import ts from 'typescript'

/**
 * Wrap an expression as a statement without cloning it.
 * @param options - Expression to insert into statement position.
 * @returns The statement containing the original expression.
 */
export const convertExpressionToStatement = ({
  expression,
}: {
  /**
   * Expression inserted directly into the generated AST.
   */
  expression: ts.Expression
}) => {
  const statement = ts.factory.createExpressionStatement(expression)
  return statement
}
