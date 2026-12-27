/**
 * Contracts for the `SpecSource` service: how a specification reference is
 * classified, the request options that reach the network (headers stay
 * `Redacted` so they never print), and the loaded result every target receives.
 */
import type * as Duration from 'effect/Duration'
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as HttpClient from 'effect/http/HttpClient'
import type * as Stdio from 'effect/Stdio'
import type * as Redacted from 'effect/Redacted'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type {
  MissingAnswer,
  PromptCancelled,
  PromptFailed,
  SpecInvalid,
  SpecUnreachable,
} from '../errors'
import type { SourceLabel } from '../errors.types'
import type { PrompterShape } from './prompter.types'

/** One HTTP header passed with `--header "Name: value"`. */
export type RequestHeader = {
  /** Header name, validated as an HTTP token. */
  readonly name: string
  /** Header value; redacted so logs, errors and JSON output cannot show it. */
  readonly value: Redacted.Redacted<string>
}

/** A specification reference after classification. */
export type SpecOrigin =
  | {
      readonly kind: 'file'
      /** Absolute path of the file. */
      readonly absolutePath: string
      /** Path as the user typed it, for messages. */
      readonly display: string
    }
  | {
      readonly kind: 'url'
      /** Full URL, including any query string, used only for the request. */
      readonly url: URL
      /** URL without credentials, query string or fragment, safe to print and store. */
      readonly display: string
    }
  | { readonly kind: 'stdin'; readonly display: 'stdin' }

/** How to read and prepare the specification. */
export type LoadOptions = {
  /** Headers sent to the specification URL and same-origin `$ref` URLs only. */
  readonly headers: ReadonlyArray<RequestHeader>
  /** Limit for fetching a URL, including the body. */
  readonly timeout: Duration.Duration
  /** Resolve external `$ref`s before validation (`--no-bundle` turns this off). */
  readonly bundle: boolean
}

/** Bytes read from the origin before canonicalization. */
export type RawSpec = {
  /** Exact bytes read. */
  readonly bytes: Uint8Array
  /** Headers that worked, including one entered at a 401/403 prompt; memory only. */
  readonly headers: ReadonlyArray<RequestHeader>
}

/** The validated, normalized specification shared by every target. */
export type LoadedSpec = {
  /** Where it came from. */
  readonly origin: SpecOrigin
  /** SHA-256 of the exact bytes read, before bundling. */
  readonly rawSha256: string
  /** The OpenAPI 3.1 document, operations and diagnostics. */
  readonly canonical: CanonicalOpenApi
}

/** Every failure `SpecSource.load` can end with. */
export type SpecSourceError =
  | SpecUnreachable
  | SpecInvalid
  | PromptCancelled
  | MissingAnswer
  | PromptFailed

/** Loads specifications; see `SpecSource`. */
export type SpecSourceShape = {
  /**
   * Read, bundle and canonicalize one specification.
   * @param reference - File path, `http(s)` URL, or `-` for stdin.
   * @param options - Headers, timeout and bundling.
   */
  readonly load: (
    reference: string,
    options: LoadOptions,
  ) => Effect.Effect<LoadedSpec, SpecSourceError>
}

/** Input limits; the default matches the hosted upload limit. */
export type SpecSourceLimitsShape = {
  /** Largest specification or referenced file accepted, in bytes. */
  readonly maxBytes: number
}

/** One external `$ref` and the JSON pointer where it appears. */
export type ExternalRef = {
  /** The reference as written, such as `./schemas.yaml#/Pet`. */
  readonly ref: string
  /** JSON pointer of the `$ref` key. */
  readonly pointer: string
}

/** Content handed to the canonical pipeline after optional bundling. */
export type PreparedContent = {
  /** Raw bytes, or bundled JSON text. */
  readonly content: Uint8Array | string
  /** Filename hint used only for format detection. */
  readonly filename: string
}

/** Reads one location referenced by an external `$ref`. */
export type RefReader = (location: string) => Effect.Effect<string, SpecInvalid>

/** Services `SpecSource` captures when its Layer is built. */
export type SpecSourceDeps = {
  /** Platform file system. */
  readonly fs: FileSystem.FileSystem
  /** Platform HTTP client. */
  readonly client: HttpClient.HttpClient
  /** Platform stdio, for `-`. */
  readonly stdio: Stdio.Stdio
  /** The run's prompter, for the 401/403 header question. */
  readonly prompter: PrompterShape
}

export type { SourceLabel }
