import type { ClassDecorator } from './classes.types'
import * as Array from 'effect/Array'
import ts from 'typescript'

import { createTypeNode } from './typedef'
import {
  type AccessLevel,
  type FunctionParameter,
  toAccessLevelModifiers,
  toExpression,
  toParameterDeclarations,
} from './types'
import { addLeadingJSDocComment, type Comments, isType } from './compiler.utils'

/**
 * Construct a class constructor with ordered parameters and statements.
 * @param options - Access level, JSDoc and body formatting; multiline defaults to true.
 * @returns A constructor node; omitted parameters and statements produce an empty body.
 */
export const createConstructorDeclaration = ({
  accessLevel,
  comment,
  multiLine = true,
  parameters = [],
  statements = [],
}: {
  /**
   * Optional visibility modifier; omission emits no access keyword.
   */
  accessLevel?: AccessLevel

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
   * Body statements emitted in caller order.
   */
  statements?: ts.Statement[]
}) => {
  const node = ts.factory.createConstructorDeclaration(
    toAccessLevelModifiers(accessLevel),
    toParameterDeclarations(parameters),
    ts.factory.createBlock(statements, multiLine),
  )
  if (comment?.length) {
    addLeadingJSDocComment(node, comment)
  }
  return node
}

/**
 * Construct a class method with optional static/access modifiers.
 * @param options - Method name, parameters, return type, JSDoc and ordered body statements.
 * @returns A method node; static defaults to false and multiline defaults to true.
 */
export const createMethodDeclaration = ({
  accessLevel,
  comment,
  isStatic = false,
  multiLine = true,
  name,
  parameters = [],
  returnType,
  statements = [],
}: {
  /**
   * Optional visibility modifier; omission emits no access keyword.
   */
  accessLevel?: AccessLevel

  /**
   * Leading JSDoc lines; absent or empty input emits no comment.
   */
  comment?: Comments | undefined

  /**
   * Emit the static modifier when true; defaults to false.
   */
  isStatic?: boolean

  /**
   * Multiline formatting policy passed to the TypeScript factory.
   */
  multiLine?: boolean

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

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
  let modifiers = toAccessLevelModifiers(accessLevel)
  if (isStatic) {
    modifiers = [
      ...modifiers,
      ts.factory.createModifier(ts.SyntaxKind.StaticKeyword),
    ]
  }
  const node = ts.factory.createMethodDeclaration(
    modifiers,
    undefined,
    ts.factory.createIdentifier(name),
    undefined,
    [],
    toParameterDeclarations(parameters),
    returnType ? createTypeNode(returnType) : undefined,
    ts.factory.createBlock(statements, multiLine),
  )
  if (comment) {
    addLeadingJSDocComment(node, comment)
  }
  return node
}

/**
 * Construct an exported class with the established spacing between members.
 * @param options - Class name, optional decorator and members in declaration order.
 * @returns An exported class; unsupported decorator literal values are omitted.
 */
export const createClassDeclaration = ({
  decorator,
  members = [],
  name,
}: {
  /**
   * Optional class decorator and literal argument values.
   */
  decorator?: ClassDecorator | undefined

  /**
   * Class members emitted in caller order with existing spacing.
   */
  members?: ts.ClassElement[]

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string
}) => {
  let modifiers: ts.ModifierLike[] = [
    ts.factory.createModifier(ts.SyntaxKind.ExportKeyword),
  ]
  if (decorator) {
    modifiers = [
      ts.factory.createDecorator(
        ts.factory.createCallExpression(
          ts.factory.createIdentifier(decorator.name),
          undefined,
          decorator.args
            .map((arg) => toExpression({ value: arg }))
            .filter(isType<ts.Expression>),
        ),
      ),
      ...modifiers,
    ]
  }
  // Add newline between each class member.
  const m = Array.flatMap(members, (member) => [
    member,
    // The printer accepts this synthetic newline sentinel as a class element.
    // Preserve the established emitted whitespace; no semantic member is added.
    ts.factory.createIdentifier('\n') as unknown as ts.ClassElement,
  ])
  return ts.factory.createClassDeclaration(
    modifiers,
    ts.factory.createIdentifier(name),
    [],
    [],
    m,
  )
}
