import * as classes from './classes'
import * as convert from './convert'
import * as functions from './function'
import * as module from './module'
import * as _return from './return'
import * as transform from './transform'
import * as typedef from './typedef'
import * as types from './types'
import { stringToTsNodes, tsNodeToString } from './utils'

export { TypeScriptFile } from './compiler-file'
export { CompilerService } from './compiler.service'
export { CompilerError } from './compiler.errors'
export { CompilerFileOptions } from './compiler.schemas'
export type {
  CompilerAdapter,
  CompilerFile,
  CompilerFileOptions as CompilerFileOptionsType,
  CompilerServiceShape,
  PrintNodeOptions,
} from './compiler.types'
export type { Property } from './typedef'
export type { FunctionParameter } from './types'
export type { Comments } from './utils'
export type { ClassElement, Node, TypeNode } from 'typescript'

/**
 * Synchronous AST factories and compatibility parsing/printing; CompilerService owns file workflows.
 */
export const compiler = {
  class: {
    constructor: classes.createConstructorDeclaration,
    create: classes.createClassDeclaration,
    method: classes.createMethodDeclaration,
  },
  convert: {
    expressionToStatement: convert.convertExpressionToStatement,
  },
  export: {
    all: module.createExportAllDeclaration,
    const: module.createExportConstVariable,
    named: module.createNamedExportDeclarations,
  },
  function: {
    call: functions.createCallExpression,
  },
  import: {
    named: module.createNamedImportDeclarations,
  },
  logic: {
    access: transform.createAccessExpression,
    if: transform.createIfStatement,
    safeAccess: transform.createSafeAccessExpression,
  },
  return: {
    functionCall: _return.createReturnFunctionCall,
    statement: _return.createReturnStatement,
  },
  transform: {
    alias: transform.createAlias,
    arrayTransformMutation: transform.createArrayTransformMutation,
    dateTransformMutation: transform.createDateTransformMutation,
    mapArray: transform.createArrayMapTransform,
    newDate: transform.createDateTransformerExpression,
    responseArrayTransform: transform.createResponseArrayTransform,
    transformItem: transform.createFunctionTransformMutation,
  },
  typedef: {
    alias: typedef.createTypeAliasDeclaration,
    array: typedef.createTypeArrayNode,
    basic: typedef.createTypeNode,
    interface: typedef.createTypeInterfaceNode,
    intersect: typedef.createTypeIntersectNode,
    record: typedef.createTypeRecordNode,
    tuple: typedef.createTypeTupleNode,
    union: typedef.createTypeUnionNode,
  },
  types: {
    array: types.createArrayType,
    enum: types.createEnumDeclaration,
    function: types.createFunction,
    object: types.createObjectType,
  },
  utils: {
    toNode: stringToTsNodes,
    toString: tsNodeToString,
  },
}
