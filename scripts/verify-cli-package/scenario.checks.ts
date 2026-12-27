/**
 * Pure checks over CLI output used by the scenario and the runtime smoke test:
 * the `inspect --json` document, the targets a manifest lists, the version
 * line and the `--help` command list. Each returns problem lines, empty when
 * the output is right, so the workflow decides how to report them.
 */
import * as Schema from 'effect/Schema'
import type { TreeSnapshot } from './output-tree.types'
import { helpCommands } from './verify.matrix'

/** The part of `inspect --json` the verification reads. */
const InspectDocument = Schema.fromJsonString(
  Schema.Struct({
    ok: Schema.Boolean,
    result: Schema.Struct({
      title: Schema.String,
      operations: Schema.Number,
    }),
  }),
)

/**
 * Check the `inspect --json` document.
 * @param stdout - Standard output of the run.
 * @returns Problem lines: unreadable JSON, `ok` not true, no title or no operations.
 */
export const inspectProblems = (stdout: string): string[] => {
  const decoded = Schema.decodeUnknownExit(InspectDocument)(stdout)
  if (decoded._tag === 'Failure')
    return [`stdout is not one inspect JSON document: ${stdout.slice(0, 200)}`]
  const { ok, result } = decoded.value
  return [
    ...(ok ? [] : ['the document says ok: false']),
    ...(result.title === '' ? ['the API title is empty'] : []),
    ...(result.operations > 0 ? [] : ['the API has no operations']),
  ]
}

/**
 * Check that every target folder holds files.
 * @param snapshot - The output folder's snapshot.
 * @param targets - Target folder names that must be present.
 * @returns One line per target folder with no files.
 */
export const missingTargets = (
  snapshot: TreeSnapshot,
  targets: ReadonlyArray<string>,
): string[] =>
  targets
    .filter(
      (target) =>
        ![...snapshot.keys()].some((file) => file.startsWith(`${target}/`)),
    )
    .map((target) => `no files were written under ${target}/`)

/**
 * Check the `--version` output.
 * @param stdout - Standard output of `--version`.
 * @param version - The version in the packed `package.json`.
 * @returns A problem line when the output does not contain the version.
 */
export const versionProblems = (stdout: string, version: string): string[] =>
  stdout.includes(version)
    ? []
    : [
        `--version printed ${JSON.stringify(stdout.trim())}, expected ${version}`,
      ]

/**
 * Check that `--help` lists every command.
 * @param stdout - Standard output of `--help`.
 * @returns One line per command missing from the help text.
 */
export const helpProblems = (stdout: string): string[] =>
  helpCommands
    .filter((command) => !new RegExp(`^\\s+${command}\\s`, 'm').test(stdout))
    .map((command) => `--help does not list the ${command} command`)
