/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#xml-object
 */
export interface OpenApiXml {
  /**
   * Name retained by the portable generator contract.
   */
  name?: string

  /**
   * Namespace retained by the portable generator contract.
   */
  namespace?: string

  /**
   * Prefix retained by the portable generator contract.
   */
  prefix?: string

  /**
   * Attribute retained by the portable generator contract.
   */
  attribute?: boolean

  /**
   * Wrapped retained by the portable generator contract.
   */
  wrapped?: boolean
}
