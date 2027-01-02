/**
 * What the monorepo setup tells the user: the files it wrote or would write,
 * the limit of a TypeScript-only package, and the command that is left to run.
 */
import * as Effect from 'effect/Effect'
import { commitLines, resultData } from '../commands/commit-report'
import type { CommitResult } from '../services/output-writer.types'
import { Reporter } from '../services/reporter.service'
import { installCommand } from './setup.install'
import type { PreparedSetup, SetupAnswers } from './setup.types'

/**
 * Report the files of a setup.
 * @param result - What the commit did, or would do in a dry run.
 * @param prepared - Plans and edits of the setup.
 * @param path - Configuration file.
 * @param answers - Answers of the setup.
 * @returns Completion, after the targets' notices and the result.
 */
export const reportSetup = Effect.fn('setup.report')(function* (
  result: CommitResult,
  { plans, edits }: PreparedSetup,
  path: string,
  { loaded }: SetupAnswers,
) {
  const reporter = yield* Reporter
  const notices = [
    ...plans.flatMap((plan) => plan.notices ?? []),
    // The setup ends with the install or its command, so it is not asked for twice.
    ...(result.packages?.diagnostics ?? [])
      .filter(({ code }) => code !== 'INSTALL_NEEDED')
      .map(({ message }) => message),
  ]
  yield* Effect.forEach(notices, (notice) => reporter.warn(notice), {
    discard: true,
  })
  const [write, edit] = result.dryRun
    ? ['Would write', 'Would edit']
    : ['Wrote', 'Edited']
  yield* reporter.result({
    command: 'init',
    lines: [
      `${write} ${path}`,
      ...edits.map((file) => `${edit} ${file.path}`),
      ...commitLines(result),
    ],
    data: {
      ...resultData(result, plans, loaded),
      path,
      edited: edits.map((file) => file.path),
    },
  })
})

/**
 * State what an app needs to use the SDK.
 * @param name - Name of the SDK package.
 * @returns The note, for an SDK generated as TypeScript.
 */
export const typeScriptNote = (name: string): string =>
  `${name} is TypeScript source without a build. An app that uses it needs a bundler, or a runtime that loads TypeScript such as Bun or jiti, and "moduleResolution": "bundler" in its tsconfig.json.`

/**
 * The closing line of a setup.
 * @param answers - Answers of the setup.
 * @param dryRun - Whether nothing was written.
 * @returns The outro text, with the install command when the user still has to run it.
 */
export const setupClosing = (
  { install, workspace }: SetupAnswers,
  dryRun: boolean,
): string => {
  if (dryRun) return 'Nothing was written.'
  return install
    ? 'Done.'
    : `Done. Run \`${installCommand(workspace)}\` to link the packages.`
}
