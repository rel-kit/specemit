/**
 * Contracts for the `Prompter` service: one request shape per question kind,
 * each naming the flag and configuration key that answer it, plus the answers
 * accepted by `Prompter.scripted`. Commands build these requests; the Clack,
 * disabled and scripted implementations all honour the same shapes.
 */
import type * as Effect from 'effect/Effect'
import type { MissingAnswer, PromptCancelled, PromptFailed } from '../errors'

/** Identity of a question and where a non-interactive run supplies its answer. */
export type PromptKey = {
  /** Stable identifier; `Prompter.scripted` answers are keyed by it. */
  readonly id: string
  /** What is being asked, used in `MissingAnswer`: "specification location". */
  readonly label: string
  /** Flag or argument that supplies the answer, such as `<spec>` or `--out`. */
  readonly flag: string
  /** Configuration key that supplies it, when the config file can. */
  readonly configKey?: string | undefined
}

/** A free-text question. */
export type TextPrompt = PromptKey & {
  /** Question shown to the user. */
  readonly message: string
  /** Greyed example shown while the field is empty. */
  readonly placeholder?: string | undefined
  /** Pre-filled answer the user can accept with Enter. */
  readonly initialValue?: string | undefined
}

/** A masked question whose answer is a secret and must never be echoed or stored. */
export type PasswordPrompt = PromptKey & {
  /** Question shown to the user. */
  readonly message: string
}

/** One choice of a select or multiselect question. */
export type PromptOption<A extends string> = {
  /** Value returned when chosen. */
  readonly value: A
  /** Display text. */
  readonly label: string
  /** Extra text shown beside the label. */
  readonly hint?: string | undefined
}

/** A single-choice question. */
export type SelectPrompt<A extends string> = PromptKey & {
  /** Question shown to the user. */
  readonly message: string
  /** Allowed answers, in display order. */
  readonly options: ReadonlyArray<PromptOption<A>>
  /** Pre-selected answer. */
  readonly initialValue?: A | undefined
}

/** A multiple-choice question. */
export type MultiSelectPrompt<A extends string> = PromptKey & {
  /** Question shown to the user. */
  readonly message: string
  /** Allowed answers, in display order. */
  readonly options: ReadonlyArray<PromptOption<A>>
  /** Pre-selected answers. */
  readonly initialValues?: ReadonlyArray<A> | undefined
  /** Accept an answer without any choice; defaults to `false`, which asks for at least one. */
  readonly allowEmpty?: boolean | undefined
}

/** A yes/no question. */
export type ConfirmPrompt = PromptKey & {
  /** Question shown to the user. */
  readonly message: string
  /** Answer selected when the user presses Enter. */
  readonly initialValue: boolean
}

/** Failures every prompt can end with. */
export type PromptError = PromptCancelled | MissingAnswer | PromptFailed

/** The questions a command can ask; every method is lazy and interruptible. */
export type PrompterShape = {
  /** Whether questions can be answered; `false` only for `Prompter.disabled`. */
  readonly interactive: boolean
  /** Ask for free text. */
  readonly text: (prompt: TextPrompt) => Effect.Effect<string, PromptError>
  /** Ask for a secret with masked input; the answer stays in memory only. */
  readonly password: (
    prompt: PasswordPrompt,
  ) => Effect.Effect<string, PromptError>
  /** Ask for one choice. */
  readonly select: <A extends string>(
    prompt: SelectPrompt<A>,
  ) => Effect.Effect<A, PromptError>
  /** Ask for several choices: at least one, unless the question allows none. */
  readonly multiselect: <A extends string>(
    prompt: MultiSelectPrompt<A>,
  ) => Effect.Effect<ReadonlyArray<A>, PromptError>
  /** Ask a yes/no question. */
  readonly confirm: (
    prompt: ConfirmPrompt,
  ) => Effect.Effect<boolean, PromptError>
}

/** Marker answer that makes a scripted prompt behave as if the user cancelled. */
export type ScriptedCancel = { readonly _tag: 'ScriptedCancel' }

/** One scripted answer: text, a yes/no, several choices, or a cancellation. */
export type ScriptedAnswer =
  | string
  | boolean
  | ReadonlyArray<string>
  | ScriptedCancel

/** Scripted answers keyed by `PromptKey.id`. */
export type ScriptedAnswers = Readonly<Record<string, ScriptedAnswer>>
