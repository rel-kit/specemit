/**
 * Types for `runtime-harness.ts`: the parts of a generated SDK the runtime
 * specs call after importing it, the request a stubbed `fetch` records, and
 * the entry objects generated from each runtime fixture under
 * `tests/fixtures/openapi`.
 */
import type { JsonSample } from './generated-schemas-harness.types'

/** One request as the generated transport handed it to `fetch`. */
export interface SentRequest {
  /** Absolute request URL, including the query string. */
  readonly url: string

  /** HTTP method. */
  readonly method: string

  /** Request headers after the SDK merged every source. */
  readonly headers: Headers

  /** Request body: `URLSearchParams`, `FormData`, a string, bytes, or nothing. */
  readonly body: BodyInit | null | undefined

  /** Redirect mode the SDK asked `fetch` for. */
  readonly redirect: RequestRedirect | undefined
}

/** A redirect handed back under `redirect: 'manual'`. */
export interface GeneratedRedirectResult {
  /** HTTP status of the redirect. */
  readonly status: number

  /** `Location` header as the server sent it. */
  readonly location: string | undefined

  /** URL of the redirected request. */
  readonly url: string
}

/** The generated `ApiError` and `ResponseParseError` fields the specs read. */
export interface GeneratedApiError extends Error {
  /** HTTP status of the response. */
  readonly status: number

  /** URL of the request. */
  readonly url: string

  /** Response body: decoded for an error status, raw text for a parse failure. */
  readonly body: JsonSample | undefined
}

/** A value a generated call resolves to. */
export type Resolved =
  | JsonSample
  | undefined
  | Blob
  | FormData
  | GeneratedRedirectResult

/** Per-call options of a generated method. */
export interface CallOptions {
  /** Headers for this call; they win over every default. */
  readonly headers?: Readonly<Record<string, string>>

  /** Redirect mode for this call. */
  readonly redirect?: 'follow' | 'manual'
}

/** A generated operation method. */
export type Method = (
  input?: object,
  options?: CallOptions,
) => Promise<Resolved>

/** Options the specs pass to the generated entry class. */
export interface RuntimeConfig {
  /** Base URL; any value works because `fetch` is stubbed. */
  readonly baseUrl: string

  /** Stubbed transport. */
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>

  /** Client-wide headers. */
  readonly globalHeaders?: Readonly<Record<string, string>>

  /** Client-wide redirect mode. */
  readonly redirect?: 'follow' | 'manual'
}

/** The raw request helper every generated SDK exposes as `sdk.client`. */
export interface RawClient {
  /** Sends a GET request. */
  get(url: string, init?: object): Promise<Resolved>

  /** Sends a HEAD request. */
  head(url: string, init?: object): Promise<Resolved>
}

/** Entry object generated from `form-body-follows-encoding.json`. */
export interface CustomersSdk {
  /** Raw request helper. */
  readonly client: RawClient

  /** Resource generated from the `customers` tag. */
  readonly customers: Record<'listCustomers' | 'createCustomer', Method>
}

/** Entry object generated from `multipart-accepts-files.json`. */
export interface UploadsSdk {
  /** Resource generated from the `uploads` tag. */
  readonly uploads: Record<
    'uploadAttachment' | 'uploadDocument' | 'uploadScan' | 'uploadComposed',
    Method
  >
}

/** Entry object generated from `response-body-by-media-type.json`. */
export interface ReportsSdk {
  /** Raw request helper. */
  readonly client: RawClient

  /** Resource generated from the `reports` tag. */
  readonly reports: Record<
    'getReport' | 'createReport' | 'checkReport' | 'getFeed' | 'ping',
    Method
  >
}

/** Entry object generated from `request-body-several-media-types.json`. */
export interface ConfigMapsSdk {
  /** Resource generated from the `configmaps` tag. */
  readonly configmaps: Record<
    | 'patchConfigMap'
    | 'replaceConfigMap'
    | 'createConfigMap'
    | 'patchConfigMapStatus'
    | 'replaceConfigMapStatus',
    Method
  >
}

/** Entry object generated from `redirect-declared-by-operation.json`. */
export interface FilesSdk {
  /** Resource generated from the `files` tag. */
  readonly files: Record<'downloadArchive' | 'getFile', Method>
}

/** A generated `index.ts` module. */
export interface RuntimeSdkModule<Sdk> {
  /** Entry class, exported as the module default. */
  readonly default: new (config: RuntimeConfig) => Sdk

  /** Error thrown for a non-success status. */
  readonly ApiError: abstract new (...args: never[]) => GeneratedApiError

  /** Error thrown when a success response declares JSON that cannot be parsed. */
  readonly ResponseParseError: abstract new (
    ...args: never[]
  ) => GeneratedApiError

  /** Result class for a redirect that was not followed. */
  readonly RedirectResult: abstract new (
    ...args: never[]
  ) => GeneratedRedirectResult
}

/** What a spec gets for one fixture: the imported module and the generated text. */
export interface GeneratedRuntime<Sdk> {
  /** The imported `index.ts` module. */
  readonly module: RuntimeSdkModule<Sdk>

  /** Reads one generated file by its path relative to the SDK root. */
  readonly source: (path: string) => string
}

/** The `ZodError` a generated method rejects with when its input is invalid. */
export interface GeneratedInputError extends Error {
  /** One entry per rejected part of the input. */
  readonly issues: ReadonlyArray<{
    /** Where in the input the issue is. */
    readonly path: ReadonlyArray<PropertyKey>

    /** What the validator expected. */
    readonly message: string
  }>
}

/** How a call settled: with a value, the SDK's API error, or an input error. */
export interface Settled {
  /** Resolved value, when the call succeeded. */
  readonly value: Resolved

  /** The SDK's error, when the request failed or its response could not be used. */
  readonly error: GeneratedApiError | undefined

  /** The validator's error, when the input was rejected before any request. */
  readonly invalid: GeneratedInputError | undefined
}
