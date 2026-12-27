/**
 * With enum extension contract used by portable generator contracts.
 */
export interface WithEnumExtension {
  // NSwag uses x-enumNames for custom enum names
  /**
   * X enum names retained by the portable generator contract.
   */
  'x-enumNames'?: ReadonlyArray<string>

  /**
   * X enum descriptions retained by the portable generator contract.
   */
  'x-enum-descriptions'?: ReadonlyArray<string>

  /**
   * X enum varnames retained by the portable generator contract.
   */
  'x-enum-varnames'?: ReadonlyArray<string>
}
