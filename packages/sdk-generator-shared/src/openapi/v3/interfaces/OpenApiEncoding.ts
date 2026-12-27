import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiHeader } from './OpenApiHeader'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#encoding-object
 */
export interface OpenApiEncoding {
  /**
   * Content type retained by the portable generator contract.
   */
  contentType?: string

  /**
   * Headers retained by the portable generator contract.
   */
  headers?: Dictionary<OpenApiHeader>

  /**
   * Style retained by the portable generator contract.
   */
  style?: string

  /**
   * Explode retained by the portable generator contract.
   */
  explode?: boolean

  /**
   * Allow reserved retained by the portable generator contract.
   */
  allowReserved?: boolean
}
