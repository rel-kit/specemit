import type { Property, TypeValue } from './typedef.types'
export type { Property, TypeValue } from './typedef.types'
import ts from 'typescript'

import { addLeadingJSDocComment, type Comments, ots } from './compiler.utils'
import { tsNodeToString } from './utils'
import { escapeName, unescapeName } from '../../utils/core/escape'

/**
 * Shared null type appended to nullable types.
 */
const nullNode = ts.factory.createTypeReferenceNode('null')

/**
 * Convert a named type, numeric literal or existing type node to a type node.
 * @param base - Named type, numeric literal or existing node retained by identity.
 * @param args - Ordered generic arguments; only named references use them.
 * @returns The existing node, a numeric literal type or a named reference.
 * @throws TypeError when the generator supplies an undefined type.
 */
export const createTypeNode = (
  base: TypeValue,
  args?: TypeValue[],
): ts.TypeNode => {
  if (base === undefined) throw new TypeError('Type values must be defined.')

  if (typeof base === 'object' && ts.isTypeNode(base)) {
    return base
  }

  if (typeof base === 'number') {
    return ts.factory.createLiteralTypeNode(ots.number(base))
  }

  return ts.factory.createTypeReferenceNode(
    base,
    args?.map((arg) => createTypeNode(arg)),
  )
}

/**
 * Construct an exported type alias with optional JSDoc.
 * @param options - Alias name, referenced type and optional comment lines.
 * @returns A type alias retaining existing type-node identity.
 */
export const createTypeAliasDeclaration = ({
  comment,
  name,
  type,
}: {
  /**
   * Leading JSDoc lines; absent or empty input emits no comment.
   */
  comment?: Comments | undefined

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

  /**
   * Named/literal type input or existing compiler type node.
   */
  type: string | ts.TypeNode
}): ts.TypeAliasDeclaration => {
  const node = ts.factory.createTypeAliasDeclaration(
    [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
    ts.factory.createIdentifier(name),
    [],
    createTypeNode(type),
  )
  if (comment) {
    addLeadingJSDocComment(node, comment)
  }
  return node
}

/**
 * Append null to a type only when requested.
 * @param options - Existing node and nullable policy.
 * @returns The original node or a union containing it followed by null.
 */
const maybeNullable = ({
  isNullable,
  node,
}: {
  /**
   * Existing compiler node retained by identity.
   */
  node: ts.TypeNode

  /**
   * Append null to the enclosing type when true; defaults to false.
   */
  isNullable: boolean
}) => {
  if (!isNullable) {
    return node
  }
  return ts.factory.createUnionTypeNode([node, nullNode])
}

/**
 * Normalize escaping for a property declaration.
 * @param name - Raw or previously escaped property name.
 * @returns A string literal for quoted names, otherwise an identifier.
 */
const createPropertyName = (name: string): ts.PropertyName => {
  const escaped = escapeName(unescapeName(name))

  if (escaped.startsWith("'") && escaped.endsWith("'")) {
    return ts.factory.createStringLiteral(unescapeName(escaped))
  }

  return ts.factory.createIdentifier(escaped)
}

/** A property name that spells an index signature, such as `[key: string]`; group 1 is the key type. */
const indexSignatureName = /^\[key: (.+)\]$/

/**
 * Construct the member of an object type for one property.
 * @param property - Property name, type, required/readonly flags and JSDoc.
 * @returns An index signature when the name spells one (`[key: string]`), which a quoted property name would turn into a single literal key; otherwise a property signature.
 */
const createMemberNode = (property: Property): ts.TypeElement => {
  const modifiers = property.isReadOnly
    ? [ts.factory.createModifier(ts.SyntaxKind.ReadonlyKeyword)]
    : undefined
  const keyType = indexSignatureName.exec(unescapeName(property.name))?.[1]
  if (keyType !== undefined)
    return ts.factory.createIndexSignature(
      modifiers,
      [
        ts.factory.createParameterDeclaration(
          undefined,
          undefined,
          'key',
          undefined,
          createTypeNode(keyType),
        ),
      ],
      createTypeNode(property.type),
    )
  return ts.factory.createPropertySignature(
    modifiers,
    createPropertyName(property.name),
    property.isRequired
      ? undefined
      : ts.factory.createToken(ts.SyntaxKind.QuestionToken),
    createTypeNode(property.type),
  )
}

/**
 * Construct an object type with ordered properties and modifiers.
 * @param properties - Ordered property names, types, required/readonly flags and JSDoc.
 * @param isNullable - Append null to the whole object; defaults to false.
 * @returns An object type or its nullable union.
 */
export const createTypeInterfaceNode = (
  properties: Property[],
  isNullable: boolean = false,
) => {
  const node = ts.factory.createTypeLiteralNode(
    properties.map((property) => {
      const signature = createMemberNode(property)
      if (property.comment) {
        addLeadingJSDocComment(signature, property.comment)
      }
      return signature
    }),
  )
  return maybeNullable({ isNullable, node })
}

/**
 * Construct an ordered union of type inputs.
 * @param types - Named/literal types or existing nodes in union order.
 * @param isNullable - Append null; defaults to false.
 * @returns A union without deduplicating its members.
 */
export const createTypeUnionNode = (
  types: TypeValue[],
  isNullable: boolean = false,
) => {
  const nodes = types.map((type) => createTypeNode(type))
  if (!isNullable) {
    return ts.factory.createUnionTypeNode(nodes)
  }
  return ts.factory.createUnionTypeNode([...nodes, nullNode])
}

/**
 * Construct an ordered intersection of type inputs.
 * @param types - Named/literal types or existing nodes in intersection order.
 * @param isNullable - Union the intersection with null; defaults to false.
 * @returns The intersection or its nullable union.
 */
export const createTypeIntersectNode = (
  types: TypeValue[],
  isNullable: boolean = false,
) => {
  const nodes = types.map((type) => createTypeNode(type))
  const node = ts.factory.createIntersectionTypeNode(nodes)
  return maybeNullable({ isNullable, node })
}

/**
 * Construct a tuple from ordered type inputs.
 * @param options - Tuple members and nullable policy; nullability defaults to false.
 * @returns The tuple or a union containing the tuple and null.
 */
export const createTypeTupleNode = ({
  isNullable = false,
  types,
}: {
  /**
   * Append null to the enclosing type when true; defaults to false.
   */
  isNullable?: boolean

  /**
   * Type inputs emitted in caller order without deduplication.
   */
  types: TypeValue[]
}) => {
  const nodes = types.map((type) => createTypeNode(type))
  const node = ts.factory.createTupleTypeNode(nodes)
  return maybeNullable({ isNullable, node })
}

/**
 * Construct an index-signature object type instead of a Record alias.
 * @param keys - Types joined into the index key union.
 * @param values - Types joined into the index value union.
 * @param isNullable - Append null to the whole object; defaults to false.
 * @returns An index-signature object or its nullable union.
 * @remarks The index-signature form retains circular model reference support.
 */
export const createTypeRecordNode = (
  keys: TypeValue[],
  values: TypeValue[],
  isNullable: boolean = false,
) => {
  const keyNode = createTypeUnionNode(keys)
  const valueNode = createTypeUnionNode(values)
  // Keep the index signature: Record aliases can reject circular model references.
  const node = createTypeInterfaceNode([
    {
      isRequired: true,
      name: `[key: ${tsNodeToString({ node: keyNode, unescape: true })}]`,
      type: valueNode,
    },
  ])
  return maybeNullable({ isNullable, node })
}

/**
 * Construct Array of an ordered type union.
 * @param types - Element types in union order.
 * @param isNullable - Append null to the array; defaults to false.
 * @returns An Array reference or its nullable union.
 */
export const createTypeArrayNode = (
  types: TypeValue[],
  isNullable: boolean = false,
) => {
  const node = ts.factory.createTypeReferenceNode('Array', [
    createTypeUnionNode(types),
  ])
  return maybeNullable({ isNullable, node })
}
