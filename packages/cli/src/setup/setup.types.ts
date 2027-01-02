/**
 * Types for the monorepo setup of `specemit init`: what one question with a
 * check needs, and the answers the questions end with. Folders are written
 * `./packages/petstore`, relative to the monorepo root, the way the
 * configuration saves them.
 */
import type * as Effect from 'effect/Effect'
import type { Planners } from '../commands/generate.targets'
import type { CommitError, CommitResult } from '../services/output-writer.types'
import type { LoadedSpec } from '../services/spec-source.types'
import type { TextPrompt } from '../services/prompter.types'
import type { FileEdit, WorkspaceInfo } from '../services/workspace.types'
import type { TargetPlan } from '../targets/target.types'

/** The package a question is about; also the target that writes its `package.json`. */
export type PackageRole = 'sdk' | 'mcp'

/** An answer after its check. */
export type CheckedAnswer = {
  /** The answer in the form it is saved. */
  readonly value: string
  /** Why it cannot be used, as a sentence; absent when it can. */
  readonly problem?: string | undefined
}

/** A text question that is asked until its answer can be used. */
export type CheckedQuestion<E, R> = {
  /** The question, with the suggested answer filled in. */
  readonly prompt: TextPrompt & { readonly initialValue: string }
  /** Answer from a flag or the configuration, which skips the question when it can be used. */
  readonly supplied: string | undefined
  /** Whether `supplied` came from a flag: an unusable one then ends the run instead of being asked for. */
  readonly fromFlag?: boolean | undefined
  /** Check one answer. */
  readonly check: (answer: string) => Effect.Effect<CheckedAnswer, E, R>
}

/** One value per generated package. */
export type PerPackage = {
  /** For the SDK package. */
  readonly sdk: string
  /** For the MCP package; absent when `mcp` is not selected. */
  readonly mcp: string | undefined
}

/** What the monorepo questions start from. */
export type SetupInput = {
  /** The monorepo. */
  readonly workspace: WorkspaceInfo
  /** The specification, already validated. */
  readonly loaded: LoadedSpec
  /** Targets to generate, `sdk` included, in the order they are written. */
  readonly targets: ReadonlyArray<keyof Planners>
}

/** Every answer of the setup; nothing is written until all of them are there. */
export type SetupAnswers = SetupInput & {
  /** Package folders. */
  readonly folders: PerPackage
  /** Package names, as the generated `package.json` files hold them. */
  readonly names: PerPackage
  /** Prepared `package.json` edits of the apps that will use the SDK. */
  readonly apps: ReadonlyArray<FileEdit>
  /** Whether to install; `false` in a dry run, which does not ask. */
  readonly install: boolean
}

/** A setup that is generated and checked but not written. */
export type PreparedSetup = {
  /** Plans of every target. */
  readonly plans: ReadonlyArray<TargetPlan>
  /** What the commit would do. */
  readonly planned: CommitResult
  /** Writes the packages. */
  readonly commit: Effect.Effect<CommitResult, CommitError>
  /** Edits of the workspace declaration and of the apps, in the order they are written. */
  readonly edits: ReadonlyArray<FileEdit>
}
