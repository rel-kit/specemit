/**
 * Types of `authSampleSource.ts`, which chooses the security requirements an
 * authentication sample is built from and decides whether the sample client
 * configuration carries the browser credentials options.
 */
import type { AuthSample } from './authSample.types'
import type { OpenApi } from '../../openapi/index'
import type { JsonObject } from './oop.types'
import type { NormalizedSecurityRequirement } from './security.types'

/** A source contract in the form `security.ts` reads: a parsed OpenAPI document or its raw object. */
export type SecuritySource = OpenApi | JsonObject

/** Client options that make a browser attach cookies; empty when the contract has no cookie authentication. */
export interface CredentialsOptions {
  /** Turns on sending credentials; present only for cookie authentication. */
  readonly WITH_CREDENTIALS?: true

  /** Fetch credentials mode shown with `WITH_CREDENTIALS`. */
  readonly CREDENTIALS?: 'include'
}

/** What a docs page shows about authenticating to one contract. */
export interface ContractAuthSample {
  /** Requirements the sample was built from; empty for a public API. */
  readonly requirements: readonly NormalizedSecurityRequirement[]

  /** Constructor options and setter lines for the first requirement. */
  readonly sample: AuthSample

  /** Credentials options to merge into a sample client configuration. */
  readonly credentials: CredentialsOptions
}
