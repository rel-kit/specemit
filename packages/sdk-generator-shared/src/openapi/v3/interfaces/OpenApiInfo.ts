import type { OpenApiContact } from './OpenApiContact'
import type { OpenApiLicense } from './OpenApiLicense'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#info-object
 */
export interface OpenApiInfo {
  /**
   * Title retained by the portable generator contract.
   */
  title: string

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Terms of service retained by the portable generator contract.
   */
  termsOfService?: string

  /**
   * Contact retained by the portable generator contract.
   */
  contact?: OpenApiContact

  /**
   * License retained by the portable generator contract.
   */
  license?: OpenApiLicense

  /**
   * Version retained by the portable generator contract.
   */
  version: string
}
