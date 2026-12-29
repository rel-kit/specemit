/**
 * Types for `response-validation-harness.ts`: the part of the SDK generated
 * from `response-drifts-from-schema.json` that the response validation spec
 * calls after importing it at run time.
 */

/** Values of the generated `validateResponses` option. */
export type ValidationMode = 'throw' | 'warn' | 'off'

/** One pet as the stubbed server returns it; `photoUrls` is missing on purpose. */
export interface DriftedPet {
  /** Pet identifier. */
  readonly id: number
  /** Required by the contract and absent from the stubbed body. */
  readonly photoUrls?: ReadonlyArray<string>
}

/** One validation issue as the generated error exposes it. */
export interface ReportedIssue {
  /** Validator message. */
  readonly message: string
  /** Location of the mismatch inside the response body. */
  readonly path?: ReadonlyArray<PropertyKey>
}

/** The generated `ResponseValidationError` fields the spec asserts on. */
export interface GeneratedValidationError extends Error {
  /** Generated method name. */
  readonly operation: string
  /** Validator issues. */
  readonly issues: ReadonlyArray<ReportedIssue>
  /** Response body as received. */
  readonly response: ReadonlyArray<DriftedPet>
  /** The validator's original error. */
  readonly cause?: Error
}

/** Client options the spec passes to the generated entry class. */
export interface GeneratedSdkConfig {
  /** Base URL; any value works because `fetch` is stubbed. */
  readonly baseUrl: string
  /** Stubbed transport returning the drifted body. */
  readonly fetch: () => Promise<Response>
  /** Client-wide validation mode; omitted to test the default, `warn`. */
  readonly validateResponses?: ValidationMode
  /** Receives the `warn` mode report; omitted to test the default logger, the console. A level may be missing: the client then uses the console for it. */
  readonly logger?: Partial<
    Record<
      'debug' | 'error' | 'info' | 'warn',
      (message: string, detail?: ReportedDetail) => void
    >
  >
}

/** Second argument the generated client passes to `logger.warn`. */
export interface ReportedDetail {
  /** Generated method name. */
  readonly operation: string
  /** Validator issues. */
  readonly issues: ReadonlyArray<ReportedIssue>
}

/** The generated entry object. */
export interface GeneratedSdk {
  /** Resource generated from the `pets` tag. */
  readonly pets: {
    /** Calls `GET /pets`; the second argument holds per-request options. */
    listPets(
      input?: Record<string, never>,
      options?: { readonly validateResponses?: ValidationMode },
    ): Promise<ReadonlyArray<DriftedPet>>
  }
}

/** The generated `index.ts` module. */
export interface GeneratedSdkModule {
  /** Entry class, exported as the module default. */
  readonly default: new (config: GeneratedSdkConfig) => GeneratedSdk
  /** Error class exported for `instanceof` checks. */
  readonly ResponseValidationError: new (
    operation: string,
    issues: ReadonlyArray<ReportedIssue>,
    response: ReadonlyArray<DriftedPet>,
  ) => GeneratedValidationError
}
