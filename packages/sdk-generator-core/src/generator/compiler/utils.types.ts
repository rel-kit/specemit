/**
 * Import/export specifier with an optional alias and type-only policy.
 */
export interface ImportExportItemObject {
  /**
   * Optional local/imported or exported alias for a named symbol.
   */
  alias?: string | undefined

  /**
   * Type-only symbol policy; mixed declarations mark individual specifiers.
   */
  asType?: boolean | undefined

  /**
   * Declared or referenced symbol name supplied by the generator.
   */
  name: string
}

/**
 * JSDoc lines; false, null, undefined and empty strings are omitted when attached.
 */
export type Comments = Array<string | null | false | undefined>
