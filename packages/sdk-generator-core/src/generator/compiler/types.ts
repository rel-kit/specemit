import type {
  AccessLevel,
  FunctionParameter,
  ObjectValue,
  ObjectAssignment,
} from './types.types'
export type { AccessLevel, FunctionParameter, ObjectValue } from './types.types'
import ts from 'typescript'

import { createTypeNode } from './typedef'
import {
  addLeadingJSDocComment,
  type Comments,
  isType,
  ots,
} from './compiler.utils'

/**
 * Select nested keys only for object values whose children can be identifiers.
 * @param value - Value selected by an identifier-marked property.
 * @returns Object keys; primitive values have no nested expression properties.
 */
const identifierKeys = (value: unknown): string[] =>
  value !== null && typeof value === 'object' ? Object.keys(value) : []

/**
 * Narrow identifier text before calling the TypeScript factory.
 * @param value - Value selected by the caller's identifier policy.
 * @returns String text accepted by the identifier factory.
 * @throws TypeError when a non-object identifier value is not a string.
 */
const identifierName = (value: unknown): string => {
  if (typeof value !== 'string')
    throw new TypeError('Identifier values must be strings.')
  return value
}

/**
 * Convert supported literal values to an expression, recursively.
 * @typeParam T - Input value type; unsupported values produce no expression.
 * @param options - Value, identifier keys, shorthand policy and string unescaping.
 * @returns A literal/collection expression or undefined for unsupported values.
 */
export const toExpression = <T = unknown>({
  identifiers = [],
  shorthand = false,
  unescape = false,
  value,
}: {
  /**
   * Keys whose string values represent identifier text.
   */
  identifiers?: string[]

  /**
   * Allow shorthand when a key equals its string value.
   */
  shorthand?: boolean

  /**
   * Decode generator name escaping before creating string expressions.
   */
  unescape?: boolean

  /**
   * Value converted to a literal expression; unsupported values are omitted.
   */
  value: T
}): ts.Expression | undefined => {
  if (value === null) {
    return ts.factory.createNull()
  }

  if (Array.isArray(value)) {
    return createArrayType({ arr: value })
  }

  if (typeof value === 'object') {
    return createObjectType({ identifiers, obj: value, shorthand })
  }

  if (typeof value === 'number') {
    return ots.number(value)
  }

  if (typeof value === 'boolean') {
    return ots.boolean(value)
  }

  if (typeof value === 'string') {
    return ots.string(value, unescape)
  }
}

/**
 * Convert an optional access level into a compiler modifier list.
 * @param access - Public, protected or private; omission supplies no modifier.
 * @returns A fresh list containing zero or one access modifier.
 */
export const toAccessLevelModifiers = (
  access?: AccessLevel,
): ts.ModifierLike[] => {
  const keyword =
    access === 'public'
      ? ts.SyntaxKind.PublicKeyword
      : access === 'protected'
        ? ts.SyntaxKind.ProtectedKeyword
        : access === 'private'
          ? ts.SyntaxKind.PrivateKeyword
          : undefined
  const modifiers: ts.ModifierLike[] = []
  if (keyword) {
    modifiers.push(ts.factory.createModifier(keyword))
  }
  return modifiers
}

/**
 * Construct parameters with ordered modifiers, types and defaults.
 * @param parameters - Ordered parameters, including required/readonly policies.
 * @returns Parameter nodes; only an explicitly false isRequired emits an optional marker.
 */
export const toParameterDeclarations = (parameters: FunctionParameter[]) =>
  parameters.map((p) => {
    const modifiers = toAccessLevelModifiers(p.accessLevel)
    if (p.isReadOnly) {
      modifiers.push(ts.factory.createModifier(ts.SyntaxKind.ReadonlyKeyword))
    }
    return ts.factory.createParameterDeclaration(
      modifiers,
      undefined,
      ts.factory.createIdentifier(p.name),
      p.isRequired !== undefined && !p.isRequired
        ? ts.factory.createToken(ts.SyntaxKind.QuestionToken)
        : undefined,
      p.type !== undefined ? createTypeNode(p.type) : undefined,
      p.default !== undefined ? toExpression({ value: p.default }) : undefined,
    )
  })

/**
 * Construct an arrow function with ordered parameters and statements.
 * @param options - Async policy, return type, formatting, parameters, statements and JSDoc.
 * @returns An arrow function; omitted parameters/statements produce an empty body.
 */
export const createFunction = ({
  async,
  comment,
  multiLine,
  parameters = [],
  returnType,
  statements = [],
}: {
  /**
   * Emit the async modifier when true.
   */
  async?: boolean

  /**
   * Leading JSDoc lines; absent or empty input emits no comment.
   */
  comment?: Comments | undefined

  /**
   * Multiline formatting policy passed to the TypeScript factory.
   */
  multiLine?: boolean

  /**
   * Parameters or argument identifiers emitted in caller order.
   */
  parameters?: FunctionParameter[]

  /**
   * Optional named type or existing node for the return annotation.
   */
  returnType?: string | ts.TypeNode | undefined

  /**
   * Body statements emitted in caller order.
   */
  statements?: ts.Statement[]
}) => {
  const expression = ts.factory.createArrowFunction(
    async ? [ts.factory.createModifier(ts.SyntaxKind.AsyncKeyword)] : undefined,
    undefined,
    toParameterDeclarations(parameters),
    returnType ? createTypeNode(returnType) : undefined,
    undefined,
    ts.factory.createBlock(statements, multiLine),
  )
  if (comment) {
    addLeadingJSDocComment(expression, comment)
  }
  return expression
}

/**
 * Construct an array literal from supported values.
 * @typeParam T - Element value type recursively converted to expressions.
 * @param options - Ordered values and optional multiline policy.
 * @returns An array omitting unsupported values and preserving object-first formatting.
 */
export const createArrayType = <T>({
  arr,
  multiLine = false,
}: {
  /**
   * Array values converted in caller order.
   */
  arr: T[]

  /**
   * Multiline formatting policy passed to the TypeScript factory.
   */
  multiLine?: boolean
}): ts.ArrayLiteralExpression =>
  ts.factory.createArrayLiteralExpression(
    arr.map((value) => toExpression({ value })).filter(isType<ts.Expression>),
    // Multiline if the array contains objects, or if specified by the user.
    (!Array.isArray(arr[0]) && typeof arr[0] === 'object') || multiLine,
  )

/**
 * Construct an object from a record or ordered property/spread entries.
 * @typeParam T - Object or ordered-entry input preserving its property order.
 * @param options - Values, identifier keys, shorthand/formatting policies and JSDoc.
 * @returns An object expression omitting unsupported property values.
 * @remarks Ordered entries preserve supplied names; records apply the existing quoting rule.
 * @throws TypeError when an identifier-marked non-object value is not a string.
 */
export const createObjectType = <T extends object>({
  comments,
  identifiers = [],
  leadingComment,
  multiLine = true,
  obj,
  shorthand = false,
  unescape = false,
}: {
  /**
   * Record or ordered property/spread entries converted to expressions.
   */
  obj: T

  /**
   * Optional JSDoc indexed by property or enum-member name.
   */
  comments?: Record<string | number, Comments> | undefined

  /**
   * Keys whose string values represent identifier text.
   */
  identifiers?: string[]

  /**
   * Optional JSDoc attached to the enclosing declaration.
   */
  leadingComment?: Comments | undefined

  /**
   * Multiline formatting policy passed to the TypeScript factory.
   */
  multiLine?: boolean

  /**
   * Allow shorthand when a key equals its string value.
   */
  shorthand?: boolean

  /**
   * Decode generator name escaping before creating string expressions.
   */
  unescape?: boolean
}): ts.ObjectLiteralExpression => {
  // Object.entries widens values at the JavaScript boundary; keep them unknown
  // until the recursive literal conversion narrows them.
  const entries: [string, unknown][] = Array.isArray(obj)
    ? []
    : Object.entries(obj)
  const properties = Array.isArray(obj)
    ? obj
        .map((value: ObjectValue) => {
          // Check key value equality before possibly modifying it
          let canShorthand = false
          if ('key' in value) {
            let { key } = value
            canShorthand = key === value.value
            if (
              key.match(/^[0-9]/) &&
              key.match(/\D+/g) &&
              !key.startsWith("'") &&
              !key.endsWith("'")
            ) {
              key = `'${key}'`
            }
            if (
              key.match(/\W/g) &&
              !key.startsWith("'") &&
              !key.endsWith("'")
            ) {
              key = `'${key}'`
            }
          }
          let assignment: ObjectAssignment
          if ('spread' in value) {
            assignment = ts.factory.createSpreadAssignment(
              ts.factory.createIdentifier(value.spread),
            )
          } else if (
            shorthand &&
            canShorthand &&
            typeof value.value === 'string'
          ) {
            assignment = ts.factory.createShorthandPropertyAssignment(
              value.value,
            )
          } else {
            let initializer: ts.Expression | undefined = toExpression({
              identifiers: identifiers.includes(value.key)
                ? identifierKeys(value.value)
                : [],
              shorthand,
              unescape,
              value: value.value,
            })
            if (!initializer) {
              return undefined
            }
            // Create a identifier if the current key is one and it is not an object
            if (
              identifiers.includes(value.key) &&
              !ts.isObjectLiteralExpression(initializer)
            ) {
              initializer = ts.factory.createIdentifier(
                identifierName(value.value),
              )
            }
            assignment = ts.factory.createPropertyAssignment(
              value.key,
              initializer,
            )
          }
          if ('key' in value) {
            const comment = comments?.[value.key]
            if (comment) {
              addLeadingJSDocComment(assignment, comment)
            }
          }
          return assignment
        })
        .filter(isType<ObjectAssignment>)
    : entries
        .map(([key, value]) => {
          // Pass all object properties as identifiers if the whole object is an identifier
          let initializer: ts.Expression | undefined = toExpression({
            identifiers: identifiers.includes(key) ? identifierKeys(value) : [],
            shorthand,
            unescape,
            value,
          })
          if (!initializer) {
            return undefined
          }
          // Create a identifier if the current key is one and it is not an object
          if (
            identifiers.includes(key) &&
            !ts.isObjectLiteralExpression(initializer)
          ) {
            initializer = ts.factory.createIdentifier(identifierName(value))
          }
          // Check key value equality before possibly modifying it
          const canShorthand = key === value
          if (
            key.match(/^[0-9]/) &&
            key.match(/\D+/g) &&
            !key.startsWith("'") &&
            !key.endsWith("'")
          ) {
            key = `'${key}'`
          }
          if (key.match(/\W/g) && !key.startsWith("'") && !key.endsWith("'")) {
            key = `'${key}'`
          }
          const assignment =
            shorthand && canShorthand && typeof value === 'string'
              ? ts.factory.createShorthandPropertyAssignment(value)
              : ts.factory.createPropertyAssignment(key, initializer)
          const comment = comments?.[key]
          if (comment) {
            addLeadingJSDocComment(assignment, comment)
          }
          return assignment
        })
        .filter(isType<ts.PropertyAssignment | ts.ShorthandPropertyAssignment>)

  const expression = ts.factory.createObjectLiteralExpression(
    properties,
    multiLine,
  )

  if (leadingComment) {
    addLeadingJSDocComment(expression, leadingComment)
  }

  return expression
}

/**
 * Construct an exported enum from ordered object entries.
 * @typeParam T - Object carrying enum keys and literal initializer values.
 * @param options - Enum name, values and optional member/leading JSDoc.
 * @returns An enum declaration; unsupported initializers remain omitted.
 */
export const createEnumDeclaration = <T extends object>({
  comments,
  leadingComment,
  name,
  obj,
}: {
  /**
   * Optional JSDoc indexed by property or enum-member name.
   */
  comments?: Record<string | number, Comments> | undefined

  /**
   * Optional JSDoc attached to the enclosing declaration.
   */
  leadingComment?: Comments | undefined

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

  /**
   * Record or ordered property/spread entries converted to expressions.
   */
  obj: T
}): ts.EnumDeclaration => {
  /**
   * Declaration for typescript ast construction.
   */
  const declaration = ts.factory.createEnumDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createIdentifier(name),
    Object.entries(obj).map(([key, value]) => {
      const initializer = toExpression({ unescape: true, value })
      const assignment = ts.factory.createEnumMember(key, initializer)
      const comment = comments?.[key]
      if (comment) {
        addLeadingJSDocComment(assignment, comment)
      }
      return assignment
    }),
  )
  if (leadingComment) {
    addLeadingJSDocComment(declaration, leadingComment)
  }
  return declaration
}
