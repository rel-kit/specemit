import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiMediaType } from './OpenApiMediaType'
import type { OpenApiReference } from './OpenApiReference'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#request-body-object
 */
export interface OpenApiRequestBody extends OpenApiReference {
  /**
   * X body name retained by the portable generator contract.
   */
  'x-body-name'?: string

  /**
   * Content retained by the portable generator contract.
   */
  content: Dictionary<OpenApiMediaType>

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Nullable retained by the portable generator contract.
   */
  nullable?: boolean

  /**
   * Required retained by the portable generator contract.
   */
  required?: boolean
}
