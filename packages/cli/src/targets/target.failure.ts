/**
 * The one place generator failures become `TargetFailed` (exit 1). Every target
 * maps its generator's error through these helpers, so each failure names the
 * target, the generator phase and the message, and the "TypeScript is not
 * resolvable" case of `--verify` carries the install command instead of the
 * generator's generic text. `failure-diagnostics.ts` caps long issue lists and
 * names the verifier's codes after the target.
 */
import type { ConfigError } from 'effect/Config'
import { ArtifactWorkflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { OutputProcessorError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { GenerationIssuesError } from '@specemit/sdk-generator-shared/types/issues'
import { TargetFailed } from '../errors'
import { issueFailure, targetCode } from './failure-diagnostics'
import { toSpecDiagnostic } from '../services/spec-source.canonical'

/** Generator code reported when the verifier's compiler packages cannot be resolved. */
const verifierUnavailable = 'MCP_TYPECHECK_UNAVAILABLE'

/**
 * Map a failure of a CLI-side step around the generator (formatting, Layer configuration).
 * @param target - Target name for the message.
 * @param phase - Step that failed.
 * @returns A mapper that keeps only the failure's message.
 */
export const stepFailed =
  (target: string, phase: string) =>
  (error: Error): TargetFailed =>
    new TargetFailed({ target, phase, detail: error.message, diagnostics: [] })

/** Display name and npm package of each `--format` formatter. */
const formatters = {
  prettier: { name: 'Prettier', install: 'npm install --save-dev prettier' },
  biome: { name: 'Biome', install: 'npm install --save-dev @biomejs/biome' },
} as const

/**
 * Map a failure of the SDK's `--format` step. A formatter that cannot be
 * started is named with the command that installs it.
 * @param formatter - The `--format` value.
 * @returns A mapper to `TargetFailed` with phase `format`.
 */
export const formatFailed =
  (formatter: keyof typeof formatters) =>
  (error: Error): TargetFailed => {
    if (
      !(error instanceof OutputProcessorError) ||
      error.reason !== 'output-processor-spawn-failed'
    )
      return stepFailed('sdk', 'format')(error)
    const { name, install } = formatters[formatter]
    return new TargetFailed({
      target: 'sdk',
      phase: 'format',
      detail: `--format ${formatter} needs ${name}, but the \`${formatter}\` command was not found. Install it with \`${install}\` and run specemit through npx or a package script (they put node_modules/.bin on PATH), or drop --format.`,
      diagnostics: [],
    })
  }

/**
 * Translate one artifact workflow error.
 * @param target - Target name for the message.
 * @param error - The generator's failure.
 * @returns `TargetFailed` naming the generator phase.
 */
const workflowError = (
  target: string,
  error: ArtifactWorkflowError,
): TargetFailed =>
  new TargetFailed({
    target,
    phase: error.phase,
    detail:
      error.code === verifierUnavailable
        ? '--verify needs TypeScript and its type packages, but they are not resolvable. Install them next to specemit (npm install typescript bun-types @types/node; for mcp also @modelcontextprotocol/server @modelcontextprotocol/hono @hono/node-server hono zod) or run without --verify.'
        : error.message,
    diagnostics: error.diagnostics.map((diagnostic) => {
      const specDiagnostic = toSpecDiagnostic(diagnostic)
      return {
        ...specDiagnostic,
        code: targetCode(target, specDiagnostic.code),
      }
    }),
  })

/**
 * Map an artifact workflow failure (Scalar, MCP, Postman, verifier) or a generator Layer failure.
 * @param target - Target name for the message.
 * @returns A mapper to `TargetFailed`.
 */
export const workflowFailed =
  (target: string) =>
  (error: ArtifactWorkflowError | ConfigError): TargetFailed =>
    error instanceof ArtifactWorkflowError
      ? workflowError(target, error)
      : stepFailed(target, 'configure')(error)

/**
 * Map an SDK generation failure.
 * @param target - Target name for the message.
 * @returns A mapper to `TargetFailed`; issues become diagnostics.
 */
export const issuesFailed =
  (target: string) =>
  (error: GenerationIssuesError | ConfigError): TargetFailed =>
    error instanceof GenerationIssuesError
      ? new TargetFailed({
          target,
          phase: 'generate',
          ...issueFailure(error.issues, error.message),
        })
      : stepFailed(target, 'configure')(error)
