/**
 * The seven CLI steps and their arguments. `stepNames` fixes the order
 * (inspect first, so a broken input is reported before any target runs) and
 * `stepArgs` builds the argument list of one step for one entry: every step
 * is non-interactive (`--yes --json`), the SDK and MCP steps type-check their
 * output (`--verify`), the MCP step accepts large specifications and takes the
 * entry's own narrowing arguments. All targets of an entry share one output
 * folder, so it can be opened with `specemit preview`.
 */
import type { CorpusEntry } from './corpus.types'
import type { StepName } from './results.types'

/** The steps in the order they run for each entry. */
export const stepNames: ReadonlyArray<StepName> = [
  'inspect',
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
  'convert',
]

/** Arguments every step ends with: never prompt, print one JSON document. */
const nonInteractive = ['--yes', '--json']

/**
 * The extra arguments of a step for an entry.
 * @param step - The step.
 * @param entry - The corpus entry.
 * @returns `--verify` and the MCP arguments where they apply.
 */
const extraArgs = (
  step: StepName,
  entry: CorpusEntry,
): ReadonlyArray<string> => {
  if (step === 'sdk') return entry.skipVerify === true ? [] : ['--verify']
  if (step === 'mcp') return ['--verify', '--allow-large', ...(entry.mcp ?? [])]
  return []
}

/**
 * Build the CLI arguments of one step.
 * @param step - The step to run.
 * @param entry - The corpus entry.
 * @param input - The cached file or, for a `fetch: "url"` entry, the URL.
 * @param outDir - The entry's output folder.
 * @returns The arguments after the CLI's own path.
 */
export const stepArgs = (
  step: StepName,
  entry: CorpusEntry,
  input: string,
  outDir: string,
): ReadonlyArray<string> => {
  if (step === 'inspect') return ['inspect', input, ...nonInteractive]
  return [
    step,
    input,
    '-o',
    outDir,
    ...nonInteractive,
    ...extraArgs(step, entry),
  ]
}
