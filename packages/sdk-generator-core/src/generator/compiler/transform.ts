import ts from 'typescript'

import { convertExpressionToStatement } from './convert'
import { createReturnStatement } from './return'

/**
 * Construct optional property access along a path.
 * @param path - Root identifier followed by property identifiers.
 * @returns A chained expression; an empty path uses the undefined identifier.
 */
export const createSafeAccessExpression = (path: string[]) =>
  path
    .slice(1)
    .reduce<ts.Expression>(
      (expression, element) =>
        ts.factory.createPropertyAccessChain(
          expression,
          ts.factory.createToken(ts.SyntaxKind.QuestionDotToken),
          ts.factory.createIdentifier(element),
        ),
      ts.factory.createIdentifier(path.at(0) ?? 'undefined'),
    )

/**
 * Construct direct property access along a path.
 * @param path - Root identifier followed by property identifiers.
 * @returns Direct access; an empty path uses the undefined identifier.
 */
export const createAccessExpression = (path: string[]) =>
  path
    .slice(1)
    .reduce<ts.Expression>(
      (expression, element) =>
        ts.factory.createPropertyAccessExpression(
          expression,
          ts.factory.createIdentifier(element),
        ),
      ts.factory.createIdentifier(path.at(0) ?? 'undefined'),
    )

/**
 * Construct a conditional statement from existing AST nodes.
 * @param options - Test expression, then statement and optional else statement.
 * @returns A conditional node retaining its children.
 */
export const createIfStatement = ({
  expression,
  thenStatement,
  elseStatement,
}: {
  /**
   * Expression inserted directly into the generated AST.
   */
  expression: ts.Expression

  /**
   * Statement emitted when the test expression is truthy.
   */
  thenStatement: ts.Statement

  /**
   * Optional statement emitted when the test expression is falsy.
   */
  elseStatement?: ts.Statement
}) => ts.factory.createIfStatement(expression, thenStatement, elseStatement)

/**
 * Construct a guarded in-place conversion of a property to Date.
 * @param options - Root/property path used for the guard and assignment.
 * @returns A statement assigning new Date only when the selected value is truthy.
 */
export const createDateTransformMutation = ({
  path,
}: {
  /**
   * Root identifier followed by property identifiers in access order.
   */
  path: string[]
}): ts.Statement => {
  const safeAccessExpression = createSafeAccessExpression(path)
  const accessExpression = createAccessExpression(path)

  const thenStatement = ts.factory.createBlock([
    convertExpressionToStatement({
      expression: ts.factory.createBinaryExpression(
        accessExpression,
        ts.SyntaxKind.EqualsToken,
        ts.factory.createNewExpression(
          ts.factory.createIdentifier('Date'),
          undefined,
          [accessExpression],
        ),
      ),
    }),
  ])

  const statement = createIfStatement({
    expression: safeAccessExpression,
    thenStatement,
  })

  return statement
}

/**
 * Construct a guarded call to a named item transformer.
 * @param options - Root/property path and transformer identifier.
 * @returns A one-element statement array calling the transformer for truthy values.
 */
export const createFunctionTransformMutation = ({
  path,
  transformerName,
}: {
  /**
   * Root identifier followed by property identifiers in access order.
   */
  path: string[]

  /**
   * Item-transformer identifier invoked by generated code.
   */
  transformerName: string
}) => {
  const safeAccessExpression = createSafeAccessExpression(path)
  const accessExpression = createAccessExpression(path)

  const thenStatement = ts.factory.createBlock(
    [
      convertExpressionToStatement({
        expression: ts.factory.createCallExpression(
          ts.factory.createIdentifier(transformerName),
          undefined,
          [accessExpression],
        ),
      }),
    ],
    true,
  )

  const statement = [
    createIfStatement({
      expression: safeAccessExpression,
      thenStatement,
    }),
  ]

  return statement
}

/**
 * Construct a guarded forEach call for an array property.
 * @param options - Root/property path and transformer identifier.
 * @returns An Array.isArray guard with an ordered in-place transformation.
 */
export const createArrayTransformMutation = ({
  path,
  transformerName,
}: {
  /**
   * Root identifier followed by property identifiers in access order.
   */
  path: string[]

  /**
   * Item-transformer identifier invoked by generated code.
   */
  transformerName: string
}): ts.Statement => {
  const safeAccessExpression = createSafeAccessExpression(path)
  const accessExpression = createAccessExpression(path)

  const statement = createIfStatement({
    expression: ts.factory.createCallExpression(
      ts.factory.createPropertyAccessExpression(
        ts.factory.createIdentifier('Array'),
        ts.factory.createIdentifier('isArray'),
      ),
      undefined,
      [safeAccessExpression],
    ),
    thenStatement: ts.factory.createBlock(
      [
        convertExpressionToStatement({
          expression: ts.factory.createCallChain(
            ts.factory.createPropertyAccessExpression(
              accessExpression,
              ts.factory.createIdentifier('forEach'),
            ),
            undefined,
            undefined,
            [ts.factory.createIdentifier(transformerName)],
          ),
        }),
      ],
      true,
    ),
  })

  return statement
}

/**
 * Construct a Date conversion expression for a parameter identifier.
 * @param options - Parameter identifier supplied to new Date.
 * @returns The new Date expression without executing a conversion.
 */
export const createDateTransformerExpression = ({
  parameterName,
}: {
  /**
   * Parameter identifier referenced by the expression.
   */
  parameterName: string
}) =>
  ts.factory.createNewExpression(
    ts.factory.createIdentifier('Date'),
    undefined,
    [ts.factory.createIdentifier(parameterName)],
  )

/**
 * Construct a guarded replacement of an array property with mapped values.
 * @param options - Root/property path and expression evaluated for each item.
 * @returns A guarded assignment whose mapper parameter is named item.
 */
export const createArrayMapTransform = ({
  path,
  transformExpression,
}: {
  /**
   * Root identifier followed by property identifiers in access order.
   */
  path: string[]

  /**
   * Expression evaluated by the mapper for each item.
   */
  transformExpression: ts.Expression
}) => {
  const safeAccessExpression = createSafeAccessExpression(path)
  const accessExpression = createAccessExpression(path)

  const statement = createIfStatement({
    expression: ts.factory.createCallExpression(
      ts.factory.createPropertyAccessExpression(
        ts.factory.createIdentifier('Array'),
        ts.factory.createIdentifier('isArray'),
      ),
      undefined,
      [safeAccessExpression],
    ),
    thenStatement: ts.factory.createBlock(
      [
        convertExpressionToStatement({
          expression: ts.factory.createBinaryExpression(
            accessExpression,
            ts.factory.createToken(ts.SyntaxKind.EqualsToken),
            ts.factory.createCallChain(
              ts.factory.createPropertyAccessExpression(
                accessExpression,
                ts.factory.createIdentifier('map'),
              ),
              undefined,
              undefined,
              [
                ts.factory.createArrowFunction(
                  undefined,
                  undefined,
                  [
                    ts.factory.createParameterDeclaration(
                      undefined,
                      undefined,
                      ts.factory.createIdentifier('item'),
                      undefined,
                      undefined,
                      undefined,
                    ),
                  ],
                  undefined,
                  ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
                  transformExpression,
                ),
              ],
            ),
          ),
        }),
      ],
      true,
    ),
  })

  return statement
}

/**
 * Construct an exported const alias of an existing identifier.
 * @param options - Existing identifier and exported alias name.
 * @returns A const alias referencing the existing value.
 */
export const createAlias = ({
  existingName,
  name,
}: {
  /**
   * Existing identifier referenced by the alias.
   */
  existingName: string

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string
}) =>
  ts.factory.createVariableStatement(
    [ts.factory.createToken(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createVariableDeclarationList(
      [
        ts.factory.createVariableDeclaration(
          ts.factory.createIdentifier(name),
          undefined,
          undefined,
          ts.factory.createIdentifier(existingName),
        ),
      ],
      ts.NodeFlags.Const,
    ),
  )

/**
 * Construct an exported response transformer preserving original data.
 * @param options - Item-transformer identifier and exported transformer name.
 * @returns A const arrow function that mutates array items in order and returns data.
 */
export const createResponseArrayTransform = ({
  transform,
  name,
}: {
  /**
   * Item-transformer identifier invoked for each array element.
   */
  transform: string

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string
}) => {
  const transformFunction = ts.factory.createArrowFunction(
    undefined,
    undefined,
    [
      ts.factory.createParameterDeclaration(
        undefined,
        undefined,
        ts.factory.createIdentifier('data'),
        undefined,
        ts.factory.createKeywordTypeNode(ts.SyntaxKind.AnyKeyword),
        undefined,
      ),
    ],
    undefined,
    ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
    ts.factory.createBlock(
      [
        createIfStatement({
          expression: ts.factory.createCallExpression(
            ts.factory.createPropertyAccessExpression(
              ts.factory.createIdentifier('Array'),
              ts.factory.createIdentifier('isArray'),
            ),
            undefined,
            [ts.factory.createIdentifier('data')],
          ),
          thenStatement: ts.factory.createBlock(
            [
              convertExpressionToStatement({
                expression: ts.factory.createCallExpression(
                  ts.factory.createPropertyAccessExpression(
                    ts.factory.createIdentifier('data'),
                    ts.factory.createIdentifier('forEach'),
                  ),
                  undefined,
                  [ts.factory.createIdentifier(transform)],
                ),
              }),
            ],
            true,
          ),
        }),
        createReturnStatement({
          expression: ts.factory.createIdentifier('data'),
        }),
      ],
      true,
    ),
  )

  const declaration = ts.factory.createVariableStatement(
    [ts.factory.createToken(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createVariableDeclarationList(
      [
        ts.factory.createVariableDeclaration(
          ts.factory.createIdentifier(name),
          undefined,
          undefined,
          transformFunction,
        ),
      ],
      ts.NodeFlags.Const,
    ),
  )

  return declaration
}
