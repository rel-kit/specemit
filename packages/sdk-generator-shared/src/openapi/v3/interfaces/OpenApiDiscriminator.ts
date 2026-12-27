import type { Dictionary } from '../../common/interfaces/Dictionary'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#discriminator-object
 */
export interface OpenApiDiscriminator {
  /**
   * Property name retained by the portable generator contract.
   */
  propertyName: string

  /**
   * Mapping retained by the portable generator contract.
   */
  mapping?: Dictionary<string>
}
