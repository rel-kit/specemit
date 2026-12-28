/**
 * Types of the smoke call: the `SmokeCaller` service contract and the view
 * the driver takes of a generated SDK. An SDK client is a tree of resource
 * objects whose leaves are async methods taking one input record, which is
 * all the driver relies on: it walks the tree by name and checks each step at
 * run time.
 */
import type * as Effect from 'effect/Effect'
import type * as Schema from 'effect/Schema'
import type { CommandRunnerShape } from '../verify-cli-package/command-runner.types'
import type { CorpusEntry, SmokeCall } from './corpus.types'
import type { SmokeResult } from './results.types'
import type { SmokeReply } from './smoke.schemas'

/** The driver's one-line answer. */
export type SmokeReply = typeof SmokeReply.Type

/** A generated SDK method: one optional input record, a JSON response. */
export type SdkMethod = (
  ...input: ReadonlyArray<NonNullable<SmokeCall['input']>>
) => Promise<Schema.Json>

/** A generated SDK resource: nested resources and methods by name. */
export interface SdkNode {
  readonly [name: string]: SdkNode | SdkMethod
}

/** The generated SDK's entry module. */
export interface SdkModule {
  readonly SdkClient: new (config?: { readonly baseUrl: string }) => SdkNode
}

/** What the service's operations work with, captured once when the Layer is built. */
export interface SmokeCallerDeps {
  readonly runner: CommandRunnerShape
  /** Absolute repository root; the driver runs there. */
  readonly repository: string
  /** Absolute results folder holding the generated SDKs. */
  readonly outDir: string
}

/** Makes live calls through generated SDKs. */
export interface SmokeCallerShape {
  /**
   * Make an entry's smoke call through its generated SDK.
   * @param entry - The corpus entry whose SDK was generated.
   * @param call - The entry's `smoke` call.
   * @returns `ok` with a response preview, `unavailable` when the remote API or the network failed, `failed` for anything else. Never an Effect failure.
   */
  readonly call: (
    entry: CorpusEntry,
    call: SmokeCall,
  ) => Effect.Effect<SmokeResult>
}
