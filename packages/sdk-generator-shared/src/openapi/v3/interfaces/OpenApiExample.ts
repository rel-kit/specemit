import type { OpenApiReference } from './OpenApiReference'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#example-object
 */
export interface OpenApiExample extends OpenApiReference {
  /**
   * Summary retained by the portable generator contract.
   */
  summary?: string

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Value retained by the portable generator contract.
   */
  value?: unknown

  /**
   * External value retained by the portable generator contract.
   */
  externalValue?: string
}
