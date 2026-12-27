import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiHeader } from './OpenApiHeader'
import type { OpenApiLink } from './OpenApiLink'
import type { OpenApiMediaType } from './OpenApiMediaType'
import type { OpenApiReference } from './OpenApiReference'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#response-object
 */
export interface OpenApiResponse extends OpenApiReference {
  /**
   * Description retained by the portable generator contract.
   */
  description: string

  /**
   * Headers retained by the portable generator contract.
   */
  headers?: Dictionary<OpenApiHeader>

  /**
   * Content retained by the portable generator contract.
   */
  content?: Dictionary<OpenApiMediaType>

  /**
   * Links retained by the portable generator contract.
   */
  links?: Dictionary<OpenApiLink>
}
