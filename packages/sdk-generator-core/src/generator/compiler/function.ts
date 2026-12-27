import ts from 'typescript'

/**
 * Construct a call whose parameters are identifier text.
 * @param options - Function name and parameter identifiers in call order.
 * @returns A call expression without type arguments.
 */
export const createCallExpression = ({
  parameters,
  functionName,
}: {
  /**
   * Parameters or argument identifiers emitted in caller order.
   */
  parameters: Array<string>

  /**
   * Identifier text used for the called function.
   */
  functionName: string
}) => {
  const functionIdentifier = ts.factory.createIdentifier(functionName)

  const callExpression = ts.factory.createCallExpression(
    functionIdentifier,
    undefined,
    parameters.map((parameter) => ts.factory.createIdentifier(parameter)),
  )

  return callExpression
}
