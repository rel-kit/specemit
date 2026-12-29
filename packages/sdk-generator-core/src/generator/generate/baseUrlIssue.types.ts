/**
 * Types of `baseUrlIssue.ts`, which warns about a relative default base URL
 * of a generated SDK and has to say truthfully where that URL comes from.
 */

/**
 * Where the default base URL of a generated client comes from: the first
 * `servers` entry of the contract, another part of the contract (a Swagger 2
 * `basePath` without a `host`), or a base URL the run set itself.
 */
export type BaseUrlOrigin = 'servers' | 'contract' | 'option'

/** How the warning names one origin. */
export interface BaseUrlWording {
  /** Start of the warning sentence, naming the source of the URL. */
  readonly subject: string

  /** JSON Pointer of the server entry; absent unless the URL was read from it. */
  readonly pointer?: string
}
