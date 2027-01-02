/**
 * Support for the specs of the monorepo setup in `init`. `queuedPrompter`
 * answers each question from a list, one entry per time it is asked, accepts
 * the suggestion of a text question that has no entry, and records what was
 * asked. `init` runs the command with it in a sample repository.
 */
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as ChildProcess from 'effect/process/ChildProcess'
import * as ChildProcessSpawner from 'effect/process/ChildProcessSpawner'
import { Prompter } from '../../src/services/prompter.service'
import { makeScriptedPrompter } from '../../src/services/prompter.scripted'
import type {
  PrompterShape,
  ScriptedAnswer,
} from '../../src/services/prompter.types'
import { fixture, runCommand, snapshot } from './harness'
import type { RunOptions } from './harness.types'
import type {
  AskedQuestion,
  QueuedAnswers,
  RecordedInstall,
  SetupOutcome,
} from './setup.types'
import { finishedHandle } from './spawner'
import { repository } from './workspace'
import type { RepositoryFiles } from './workspace.types'

/**
 * Build a prompter that answers from lists.
 * @param answers - Answers by question id.
 * @param asked - Receives every question.
 * @returns The prompter; a question without an answer left fails with `MissingAnswer`, so a spec cannot loop.
 */
const queuedPrompter = (
  answers: QueuedAnswers,
  asked: Array<AskedQuestion>,
): PrompterShape => {
  /** Record a question and answer it once. */
  const next = (question: AskedQuestion): PrompterShape => {
    const index = asked.filter(({ id }) => id === question.id).length
    asked.push(question)
    const answer: ScriptedAnswer | undefined =
      answers[question.id]?.[index] ??
      (index === 0 ? question.suggested : undefined)
    return makeScriptedPrompter(
      answer === undefined ? {} : { [question.id]: answer },
    )
  }
  return {
    interactive: true,
    text: (prompt) =>
      next({
        id: prompt.id,
        message: prompt.message,
        suggested: prompt.initialValue,
      }).text(prompt),
    password: (prompt) => next(prompt).password(prompt),
    select: (prompt) =>
      next({ id: prompt.id, message: prompt.message }).select(prompt),
    multiselect: (prompt) =>
      next({
        id: prompt.id,
        message: prompt.message,
        options: prompt.options.map(({ value }) => value),
      }).multiselect(prompt),
    confirm: (prompt) => next(prompt).confirm(prompt),
  }
}

/**
 * A repository without a Specemit configuration: two apps and one package.
 * @param files - Files added or replaced.
 * @returns Its absolute root.
 */
export const plainMonorepo = (files: RepositoryFiles = {}) =>
  repository({
    'package.json': {
      name: '@acme/root',
      private: true,
      packageManager: 'bun@1.5.0',
      workspaces: ['apps/*', 'packages/*'],
    },
    'apps/docs/package.json': { name: 'docs', private: true },
    'apps/web/package.json': { name: 'web', private: true },
    'packages/ui/package.json': { name: '@acme/ui', private: true },
    ...files,
  })

/**
 * Run `specemit init` with queued answers.
 * @param cwd - Repository root.
 * @param answers - Answers that differ from: accept the setup, select `sdk`, no apps, no install, replace the configuration.
 * @param argv - Flags; the sample specification is passed when they name none.
 * @param options - Other run options.
 * @returns The outcome with every question asked.
 */
export const init = (
  cwd: string,
  answers: QueuedAnswers = {},
  argv: ReadonlyArray<string> = [],
  options: Omit<RunOptions, 'cwd'> = {},
) =>
  Effect.gen(function* () {
    const asked: Array<AskedQuestion> = []
    const prompter = Layer.succeed(
      Prompter,
      queuedPrompter(
        {
          monorepo: [true],
          input: [fixture('petstore-v3.json')],
          targets: [['sdk']],
          apps: [[]],
          install: [false],
          overwrite: [true],
          ...answers,
        },
        asked,
      ),
    )
    const run = yield* runCommand(['init', ...argv], {
      cwd,
      prompter,
      ...options,
    })
    return { ...run, asked } satisfies SetupOutcome
  })

/**
 * List the ids of the questions a run asked.
 * @param run - Outcome of `init`.
 * @returns The ids in order.
 */
export const askedIds = (run: SetupOutcome): ReadonlyArray<string> =>
  run.asked.map(({ id }) => id)

/**
 * A spawner that records installs with the files on disk at that moment.
 * @param root - Repository root.
 * @param installs - Receives every command.
 * @param code - Exit code of every command.
 * @returns The spawner Layer.
 */
export const installSpawner = (
  root: string,
  installs: Array<RecordedInstall>,
  code = 0,
) =>
  Layer.succeed(
    ChildProcessSpawner.ChildProcessSpawner,
    ChildProcessSpawner.make((command) =>
      Effect.gen(function* () {
        const files = Object.keys(yield* Effect.orDie(snapshot(root)))
        if (ChildProcess.isStandardCommand(command))
          installs.push({
            command: [command.command, ...command.args].join(' '),
            cwd: command.options.cwd,
            files,
          })
        return finishedHandle(code)
      }),
    ),
  )
