/**
 * Types for `requestTransport.ts`: what `oop.ts` tells it about a generated
 * method's signature and the method parts it gets back for an operation that
 * declares a redirect.
 */

/** Names that make up the signature of one generated operation method. */
export interface MethodSignature {
  /** Method name, such as `downloadArchive`. */
  readonly name: string

  /** Name of the method's input type. */
  readonly input: string

  /** Whether the caller must pass the input argument. */
  readonly inputRequired: boolean

  /** Name of the method's response type. */
  readonly response: string
}

/** Redirect-dependent parts of one generated operation method. */
export interface RedirectMethodParts {
  /** Overload signatures placed before the implementation; empty without a declared redirect. */
  readonly overloads: readonly string[]

  /** Type the implementation's promise resolves to. */
  readonly returnType: string

  /** Statement that returns a `RedirectResult` before validation, when one is possible. */
  readonly guard?: string
}
