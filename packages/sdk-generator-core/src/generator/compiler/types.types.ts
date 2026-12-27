import type ts from 'typescript'
import type { TypeValue } from './typedef.types'

/**
 * Visibility keywords accepted by class methods, constructors and parameters.
 */
export type AccessLevel = 'public' | 'protected' | 'private'

/**
 * Parameter declaration inputs, including constructor parameter-property modifiers.
 */
export type FunctionParameter = {
  /**
   * Optional visibility modifier; omission emits no access keyword.
   */
  accessLevel?: AccessLevel

  /**
   * Literal default value; undefined emits no initializer.
   */
  default?: unknown

  /**
   * Emit a readonly modifier when true.
   */
  isReadOnly?: boolean

  /**
   * Requiredness interpreted by the owning property/parameter factory.
   */
  isRequired?: boolean

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

  /**
   * Named/literal type input or existing compiler type node.
   */
  type?: TypeValue
}

/**
 * Ordered property or spread entry for an object literal.
 */
export type ObjectValue =
  | {
      /**
       * Identifier referenced by an object spread entry.
       */
      spread: string
    }
  | {
      /**
       * Property name emitted by the ordered-entry factory.
       */
      key: string

      /**
       * Value converted to a literal expression; unsupported values are omitted.
       */
      value: unknown
    }

/**
 * Supported object-literal members after undefined values have been omitted.
 */
export type ObjectAssignment =
  | ts.PropertyAssignment
  | ts.ShorthandPropertyAssignment
  | ts.SpreadAssignment
