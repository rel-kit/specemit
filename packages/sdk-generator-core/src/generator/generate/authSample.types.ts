/**
 * Types of `authSample.ts`, which turns the security requirements of a
 * contract into the authentication sample shown in the generated README and
 * SDK configuration docs.
 */

/** Client constructor options that carry the sample credentials. */
export interface AuthSampleConfig {
  /** Header credentials by header name; absent when no scheme uses a header. */
  readonly authHeaders?: Readonly<Record<string, string>>

  /** Query credentials by parameter name; absent when no scheme uses the query string. */
  readonly globalQuery?: Readonly<Record<string, string>>
}

/** Where one security scheme puts its credential, with the sample text for it. */
export interface SchemeSample {
  /** Request part that carries the credential. */
  readonly target: 'header' | 'query' | 'cookie'

  /** Header, query parameter or cookie name. */
  readonly name: string

  /** Placeholder credential written into the constructor options. */
  readonly value: string

  /** TypeScript expression for the credential in the setter call. */
  readonly expression: string

  /** `const` lines the expression reads from. */
  readonly declarations: readonly string[]
}

/** Authentication sample of one contract. */
export interface AuthSample {
  /** Constructor options to merge into the sample configuration; empty without credentials. */
  readonly config: AuthSampleConfig

  /** Lines that set the same credentials on an existing client, after any comment lines about what the sample leaves out; empty when the contract declares no security. */
  readonly setupLines: readonly string[]
}
