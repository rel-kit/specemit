/**
 * Named contracts shared by the specification canonicalization modules: the
 * service shape, the parsed upload, the optional Postman projection, the JSON
 * member alias used while walking a contract, the Swagger 2.0 `consumes`
 * records, and the bookkeeping records that repairs and conformance checks
 * append diagnostics through.
 */
import type {
  ArtifactDiagnostic,
  CanonicalOpenApi,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { operationMethods } from './operation-projection'
import type { canonicalizeSpecification } from './specification'

/** Canonicalization contract shared by live and fixture-backed Layers. */
export interface SpecificationServiceShape {
  /**
   * Parse, repair, upgrade and index one uploaded contract; see
   * `canonicalizeSpecification` for the failure and diagnostic contract.
   */
  readonly canonicalize: typeof canonicalizeSpecification
}

/**
 * A decoded member of the shared `JsonObject` contract. Parsed JSON and YAML
 * reach the workflow untyped, so every walker narrows this value with
 * `isRecord`, `Array.isArray` or `typeof` before reading it.
 */
export type ContractValue = JsonObject[string]

/** Uploaded source after UTF-8 decoding and JSON or YAML parsing. */
export type ParsedSpecification = {
  /** Exact uploaded text, retained for hashing and provenance. */
  source: string

  /** Parsed root object, already checked against the structure limits. */
  document: JsonObject

  /** Syntax the upload was written in. */
  format: 'json' | 'yaml'
}

/** OpenAPI projection of a Postman collection supplied by the facade. */
export type ImportedSpecification = {
  /** OpenAPI 3.1 document inferred from the collection. */
  document: JsonObject

  /** Findings recorded while inferring the document, in source order. */
  diagnostics: ArtifactDiagnostic[]

  /** Mapping from generated pointers back to collection items. */
  origins: NonNullable<CanonicalOpenApi['provenance']['sourcePointers']>
}

/** Declared family and version of an uploaded contract. */
export type SourceVersion = {
  /** True when the upload is a Postman Collection v2.x. */
  postman: boolean

  /** Version exactly as written: `2.0`, `2.1`, or an OpenAPI `3.x.y`. */
  version: string
}

/**
 * How a node is interpreted while walking a contract: a `contract` object
 * carries keywords, a `map` holds named entries, `examples` holds named Example
 * objects, an `example` is one of them, and `data` is an inert payload.
 */
export type TraversalMode = 'contract' | 'map' | 'examples' | 'example' | 'data'

/**
 * Callback run for each keyword-bearing object of a contract.
 * It may mutate the node; children are read after it returns.
 */
export type ContractVisitor = (node: JsonObject, pointer: string) => void

/** Occurrences of one repair, reported as a single diagnostic. */
export type RepairTally = {
  /** Number of nodes the repair changed. */
  count: number

  /** JSON Pointer of the first changed node. */
  first?: string
}

/** Diagnostic text for one kind of repair. */
export type RepairNotice = {
  /** Stable diagnostic code. */
  code: string

  /** `warning` when generated output loses behaviour, otherwise `info`. */
  severity: 'info' | 'warning'

  /** Sentence naming the construct and what was done to it. */
  message: string

  /** True when the construct was removed rather than rewritten. */
  dropped?: boolean
}

/** Request media types declared by a Swagger 2.0 document. */
export type SwaggerConsumes = {
  /** Keys of the document's shared `in: body` parameters. */
  readonly bodyParameters: ReadonlySet<string>

  /** Non-empty operation-level `consumes`, keyed by `"<method> <route>"`. */
  readonly byOperation: ReadonlyMap<string, readonly string[]>

  /** Document-level `consumes`; empty when the document declares none. */
  readonly document: readonly string[]
}

/** One operation that takes its request body from a shared body parameter. */
export type SharedBodyUse = {
  /** Operation Object that receives the `requestBody`. */
  readonly operation: JsonObject

  /** JSON Pointer of the operation. */
  readonly pointer: string

  /** Key of the request body under `components.requestBodies`. */
  readonly name: string

  /** Media types the operation's request body must list; never empty. */
  readonly mediaTypes: readonly string[]
}

/** Conformance findings already reported, keyed by pointer and rule. */
export type ConformanceLedger = {
  /** `pointer rule` keys used to report a finding once across both passes. */
  seen: Set<string>

  /** Findings left out of the diagnostics once the report limit is reached. */
  omitted: number
}

/** One method of one path, before identities are assigned. */
export type OperationEntry = {
  /** Path template as written in `paths`. */
  route: string

  /** Lower-case HTTP method. */
  method: (typeof operationMethods)[number]

  /** Resolved Path Item Object that owns the operation. */
  pathItem: JsonObject

  /** Operation Object as written. */
  operation: JsonObject
}
