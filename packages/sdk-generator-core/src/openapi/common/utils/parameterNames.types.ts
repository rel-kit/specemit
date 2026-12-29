/**
 * Types of `parameterNames.ts`, which gives the parameters of one operation
 * distinct input names when their wire names produce the same identifier.
 */
import type { OperationParameter } from '../../index'

/** One parameter that received another name than its wire name produces. */
export interface ParameterRename {
  /** Name on the wire, as the contract writes it, such as `DateSent<`. */
  readonly wireName: string

  /** The parameter's `in`: `path`, `query`, `header`, `cookie` or `formData`. */
  readonly location: string

  /** Identifier the colliding parameters share, such as `dateSent`. */
  readonly sharedName: string

  /** Name the parameter has in the generated method input, such as `dateSentLt`. */
  readonly inputName: string
}

/** Outcome of naming the parameters of one operation. */
export interface ParameterNaming {
  /** The chosen name of every parameter that was renamed; other parameters keep theirs. */
  readonly names: ReadonlyMap<OperationParameter, string>

  /** One entry per renamed parameter, in parameter order; empty when no identifier was shared. */
  readonly renames: ReadonlyArray<ParameterRename>
}
