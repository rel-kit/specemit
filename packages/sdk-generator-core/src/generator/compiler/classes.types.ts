/**
 * Decorator name and literal arguments emitted on a generated class.
 */
export type ClassDecorator = {
  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string

  /**
   * Literal argument values converted to expressions; unsupported values are omitted.
   */
  args: unknown[]
}
