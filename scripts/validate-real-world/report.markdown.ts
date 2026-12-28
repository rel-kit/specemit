/**
 * Renders a `RunReport` as Markdown: a totals line, the matrix (one row per
 * entry, one column per check, `✓` passed, `✗` failed, `–` not run, `~` smoke
 * call unavailable) and a failures section listing each failed check with its
 * tag, code, message and pointer. The same text is `results.md` and the
 * console summary. Pure: a report in, a string out.
 */
import type { EntryResult, RunReport } from './results.types'
import { stepNames } from './steps'

/** The mark shown for each status. */
const marks = {
  ok: '✓',
  failed: '✗',
  skipped: '–',
  unavailable: '~',
} as const

/** The matrix columns after the entry name. */
const columns = ['input', ...stepNames, 'smoke']

/**
 * Keep a value on one table row or list line.
 * @param text - Any message.
 * @returns The text with line breaks and pipes made safe for a Markdown table.
 */
const oneLine = (text: string): string =>
  text.replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()

/**
 * One matrix row.
 * @param entry - The entry's result.
 * @returns The Markdown table row.
 */
const row = (entry: EntryResult): string =>
  [
    '',
    entry.name,
    marks[entry.input.status],
    ...entry.steps.map((step) => marks[step.status]),
    marks[entry.smoke.status],
    '',
  ]
    .join(' | ')
    .trim()

/**
 * The matrix table.
 * @param entries - Every entry's result.
 * @returns Header, separator and one row per entry.
 */
export const renderMatrix = (entries: ReadonlyArray<EntryResult>): string =>
  [
    `| entry | ${columns.join(' | ')} |`,
    `| --- | ${columns.map(() => ':-:').join(' | ')} |`,
    ...entries.map(row),
  ].join('\n')

/**
 * The failure lines of one entry.
 * @param entry - The entry's result.
 * @returns One list item per failed input, step and smoke call.
 */
const failureLines = (entry: EntryResult): ReadonlyArray<string> => [
  ...(entry.input.status === 'failed'
    ? [`- **${entry.name} / input**: ${oneLine(entry.input.detail ?? '')}`]
    : []),
  ...entry.steps.flatMap((step) =>
    step.error === null
      ? []
      : [
          `- **${entry.name} / ${step.step}**: \`${step.error.tag}\`` +
            ` code \`${step.error.code ?? 'none'}\`` +
            ` pointer \`${step.error.pointer ?? 'none'}\`: ${oneLine(step.error.message)}`,
        ],
  ),
  ...(entry.smoke.status === 'failed'
    ? [`- **${entry.name} / smoke**: ${oneLine(entry.smoke.detail)}`]
    : []),
]

/**
 * The smoke calls that were made.
 * @param entries - Every entry's result.
 * @returns One list item per call that was not skipped.
 */
const smokeLines = (entries: ReadonlyArray<EntryResult>) =>
  entries
    .filter((entry) => entry.smoke.status !== 'skipped')
    .map(
      (entry) =>
        `- ${entry.name}: ${entry.smoke.status}: ${oneLine(entry.smoke.detail)}`,
    )

/**
 * A titled section, or nothing when it has no lines.
 * @param title - The heading text.
 * @param lines - The section's lines.
 * @returns The heading and lines, or an empty list.
 */
const section = (title: string, lines: ReadonlyArray<string>) =>
  lines.length === 0 ? [] : ['', `## ${title}`, '', ...lines]

/**
 * Render the whole report.
 * @param report - The finished run.
 * @returns The Markdown document, ending with a newline.
 */
export const renderMarkdown = (report: RunReport): string => {
  const { totals } = report
  const seconds = (report.durationMs / 1000).toFixed(0)
  return [
    '# Real-world validation',
    '',
    `${report.startedAt}, ${totals.entries} entries in ${seconds} s: ` +
      `${totals.ok} steps passed, ${totals.failed} checks failed, ` +
      `${totals.skipped} steps not run, ${totals.smokeUnavailable} smoke calls unavailable.`,
    '',
    '`✓` passed, `✗` failed, `–` not run, `~` remote API unavailable.',
    '',
    renderMatrix(report.entries),
    ...section('Failures', report.entries.flatMap(failureLines)),
    ...section('Smoke calls', smokeLines(report.entries)),
    '',
  ].join('\n')
}
