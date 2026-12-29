/**
 * Types for the Postman credential modules: `postman-apikey-auth.ts`, which
 * reads `apikey` auth definitions, `postman-request-credentials.ts`, which
 * finds credentials sent as a request header or query parameter, and
 * `postman-credential-schemes.ts`, which declares them in the OpenAPI
 * document. They describe where a credential travels and which security
 * scheme stands for it; none of them holds a credential value.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * A member of a parsed collection. The collection is decoded JSON, so every
 * reader narrows this value with `isRecord`, `Array.isArray` or `typeof`
 * before using it.
 */
export type CollectionValue = JsonObject[string]

/** Where an API key travels. */
export type CredentialLocation = 'header' | 'query'

/** Name and location of an API key, as a Postman `apikey` auth states them. */
export type ApiKeyPlacement = {
  /** Header or query parameter name, such as `X-API-Key`. */
  readonly name: string

  /** Part of the request that carries the key. */
  readonly in: CredentialLocation
}

/** OpenAPI Security Scheme Object for a credential found on a request. */
export type CredentialScheme =
  | {
      /** HTTP authentication through the `Authorization` header. */
      readonly type: 'http'

      /** `Authorization` scheme word. */
      readonly scheme: 'bearer' | 'basic'
    }
  | {
      /** A key sent under a fixed header or query parameter name. */
      readonly type: 'apiKey'

      /** Part of the request that carries the key. */
      readonly in: CredentialLocation

      /** Header or query parameter name as the collection wrote it. */
      readonly name: string
    }

/** One credential a request sends as a header or a query parameter. */
export type RequestCredential = {
  /** JSON Pointer of the collection item that owns the request. */
  readonly requestPointer: string

  /** JSON Pointer of the header or query entry inside the collection. */
  readonly fieldPointer: string

  /** Part of the request the entry belongs to. */
  readonly location: CredentialLocation

  /** Header or query parameter name as written. */
  readonly name: string

  /** Key under `components.securitySchemes` that stands for the credential. */
  readonly schemeName: string

  /** The scheme declared under that key. */
  readonly scheme: CredentialScheme
}

/** Method and path a collection request was converted to. */
export type RequestRoute = {
  /** JSON Pointer of the collection item that owns the request. */
  readonly pointer: string

  /** Upper-case HTTP method. */
  readonly method: string

  /** Normalized OpenAPI path template. */
  readonly path: string
}
