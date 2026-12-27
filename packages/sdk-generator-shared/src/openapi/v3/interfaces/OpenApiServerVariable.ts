import type { WithEnumExtension } from '../../common/interfaces/WithEnumExtension'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#server-variable-object
 */
export interface OpenApiServerVariable extends WithEnumExtension {
  /**
   * Enum retained by the portable generator contract.
   */
  enum?: (string | number)[]

  /**
   * Default retained by the portable generator contract.
   */
  default: string

  /**
   * Description retained by the portable generator contract.
   */
  description?: string
}
