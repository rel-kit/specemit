import type ts from 'typescript'
import type { Comments } from './utils'

/** Generator type input; undefined is accepted at the type boundary but remains a factory defect. */
export type TypeValue =
  | string
  | number
  | ts.TypeNode
  | ts.EntityName
  | undefined

/**
 * Object-type property with generator-controlled requiredness and mutability.
 */
export type Property = {
  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

  /**
   * Named/literal type input or existing compiler type node.
   */
  type: TypeValue

  /**
   * Requiredness interpreted by the owning property/parameter factory.
   */
  isRequired?: boolean

  /**
   * Emit a readonly modifier when true.
   */
  isReadOnly?: boolean

  /**
   * Leading JSDoc lines; absent or empty input emits no comment.
   */
  comment?: Comments | undefined
}
