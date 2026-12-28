import type {
  GeneratorErrorStage,
  GeneratorError,
} from './GeneratorErrors.types'
export type { GeneratorError } from './GeneratorErrors.types'
import * as Data from 'effect/Data'

import {
  GenerationIssuesError,
  type GenerationIssue,
  type GenerationIssueSourceLocation,
} from '../../types/issues'

/**
 * Unexpected generator message used by portable generator contracts.
 */
const unexpectedGeneratorMessage = 'Unexpected SDK generation failure.'

/**
 * Runtime domain representation for portable generator contracts.
 */
export class ConfigError extends Data.TaggedError('ConfigError')<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason: 'config-load-failed' | 'config-validation-failed'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'configuration'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class OpenApiInputError extends Data.TaggedError('OpenApiInputError')<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * OpenAPI object, filename or URL consumed by input resolution; canonical workflows supply an in-memory document.
   */
  readonly input?: string | undefined

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason: 'input-resolution-failed' | 'input-timeout'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'input'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class ParseError extends Data.TaggedError('ParseError')<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Reason retained by the portable generator contract.
   */
  /**
   * JSON Pointer of the operation or schema the parser was reading when it
   * failed; absent when the failure could not be located.
   */
  readonly pointer?: string | undefined

  readonly reason: 'parse-failed' | 'parse-timeout'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'parse'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class GenerationIssueFailure extends Data.TaggedError(
  'GenerationIssueFailure',
)<{
  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  readonly issues: readonly GenerationIssue[]

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason: 'blocking-issues'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'blocking-issues'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class TemplateRegistrationError extends Data.TaggedError(
  'TemplateRegistrationError',
)<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason: 'template-registration-failed' | 'template-timeout'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'templates'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class ArtifactGenerationError extends Data.TaggedError(
  'ArtifactGenerationError',
)<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason:
    | 'artifact-planning-failed'
    | 'artifact-planning-timeout'
    | 'runtime-source-read-failed'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'artifact-planning'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class ArtifactWriteError extends Data.TaggedError('ArtifactWriteError')<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Output path retained by the portable generator contract.
   */
  readonly outputPath: string

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason: 'artifact-cleanup-failed' | 'artifact-write-failed'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'artifact-writing'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class OutputProcessorError extends Data.TaggedError(
  'OutputProcessorError',
)<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * Command retained by the portable generator contract.
   */
  readonly command: string

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason:
    | 'output-processor-exit-failed'
    | 'output-processor-spawn-failed'
    | 'output-processor-timeout'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'output-processing'
}> {}

/**
 * Runtime domain representation for portable generator contracts.
 */
export class UnexpectedGeneratorError extends Data.TaggedError(
  'UnexpectedGeneratorError',
)<{
  /**
   * Cause retained by the portable generator contract.
   */
  readonly cause: unknown

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Reason retained by the portable generator contract.
   */
  readonly reason: 'programmer-defect'

  /**
   * Stage retained by the portable generator contract.
   */
  readonly stage: 'unexpected'
}> {}

/**
 * To generator error message for portable generator contracts.
 * @param cause - Original failure value retained for typed recovery and diagnostics.
 * @returns The `string` result.
 */
export const toGeneratorErrorMessage = (cause: unknown): string => {
  if (cause instanceof Error && cause.message) {
    return cause.message
  }

  if (typeof cause === 'string' && cause.length > 0) {
    return cause
  }

  return unexpectedGeneratorMessage
}

/**
 * Cause record for portable generator contracts.
 * @param cause - Original failure value retained for typed recovery and diagnostics.
 * @returns The `Record<string, unknown>` result.
 */
const causeRecord = (cause: unknown): Record<string, unknown> => {
  if (!cause || typeof cause !== 'object') {
    return { cause: toGeneratorErrorMessage(cause) }
  }

  const record = cause as Record<string, unknown>
  return {
    cause: toGeneratorErrorMessage(cause),
    ...(typeof record._tag === 'string' ? { causeTag: record._tag } : {}),
    ...(typeof record.reason === 'string'
      ? { causeReason: record.reason }
      : {}),
  }
}

/**
 * Cause details for portable generator contracts.
 * @param error - Failure inspected or translated at this boundary.
 * @returns The `Record<string, unknown>` result.
 */
const causeDetails = (
  error: Exclude<GeneratorError, GenerationIssueFailure>,
): Record<string, unknown> => ({
  ...causeRecord(error.cause),
  reason: error.reason,
  stage: error.stage,
  tag: error._tag,
})

/**
 * Issue for portable generator contracts.
 * @param code - Code supplied to this operation under its declared contract.
 * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
 * @param sourceLocation - Original contract pointer or location retained for diagnostics.
 * @param details - Structured diagnostic details retained at this boundary.
 * @returns The `GenerationIssue` result.
 */
const issue = (
  code: string,
  message: string,
  sourceLocation: GenerationIssueSourceLocation,
  details: Record<string, unknown>,
): GenerationIssue => ({
  blocking: true,
  code,
  details,
  message,
  severity: 'error',
  sourceLocation,
})

/**
 * From generation issue failure for portable generator contracts.
 * @param error - Failure inspected or translated at this boundary.
 * @returns The `GenerationIssuesError` result.
 */
const fromGenerationIssueFailure = (
  error: GenerationIssueFailure,
): GenerationIssuesError => {
  if (error.issues.length > 0) {
    return new GenerationIssuesError(error.issues)
  }

  return new GenerationIssuesError([
    issue(
      'sdk-generation-issues',
      'SDK generation produced blocking issues.',
      { kind: 'unknown' },
      { reason: error.reason, stage: error.stage, tag: error._tag },
    ),
  ])
}

/**
 * Generator error tags used by portable generator contracts.
 */
const generatorErrorTags = new Set<GeneratorError['_tag']>([
  'ArtifactGenerationError',
  'ArtifactWriteError',
  'ConfigError',
  'GenerationIssueFailure',
  'OpenApiInputError',
  'OutputProcessorError',
  'ParseError',
  'TemplateRegistrationError',
  'UnexpectedGeneratorError',
])

/**
 * Test generator error under the portable generator contract.
 * @param error - Failure inspected or translated at this boundary.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isGeneratorError = (error: unknown): error is GeneratorError =>
  !!error &&
  typeof error === 'object' &&
  '_tag' in error &&
  generatorErrorTags.has(
    (
      error as {
        /**
         *  tag retained by the portable generator contract.
         */
        readonly _tag: GeneratorError['_tag']
      }
    )._tag,
  )

/**
 * Test generator error tag under the portable generator contract.
 * @typeParam Tag - Generic contract preserved by this declaration.
 * @param error - Failure inspected or translated at this boundary.
 * @param tag - Stable discriminator or grouping label used by the owning domain.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const hasGeneratorErrorTag = <Tag extends GeneratorError['_tag']>(
  error: unknown,
  tag: Tag,
): error is Extract<
  GeneratorError,
  {
    /**
     *  tag retained by the portable generator contract.
     */
    readonly _tag: Tag
  }
> => isGeneratorError(error) && error._tag === tag

/**
 * Assert never for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns No successful return; this branch raises the documented failure.
 */
const assertNever = (value: never): never => {
  throw value
}

/**
 * To generation issues error for portable generator contracts.
 * @param error - Failure inspected or translated at this boundary.
 * @returns The `GenerationIssuesError` result.
 */
export const toGenerationIssuesError = (
  error: GeneratorError | GenerationIssuesError | unknown,
): GenerationIssuesError => {
  if (error instanceof GenerationIssuesError) {
    return error
  }

  if (!isGeneratorError(error)) {
    const message = toGeneratorErrorMessage(error)
    return new GenerationIssuesError([
      issue(
        'sdk-generation-failed',
        message,
        { kind: 'unknown' },
        { ...causeRecord(error), stage: 'unexpected', tag: 'Unknown' },
      ),
    ])
  }

  switch (error._tag) {
    case 'GenerationIssueFailure':
      return fromGenerationIssueFailure(error)
    case 'ConfigError':
      return new GenerationIssuesError([
        issue(
          'sdk-config-failed',
          error.message,
          { kind: 'config' },
          causeDetails(error),
        ),
      ])
    case 'OpenApiInputError':
      return new GenerationIssuesError([
        issue(
          'sdk-openapi-input-failed',
          error.message,
          { filePath: error.input, kind: 'openapi' },
          causeDetails(error),
        ),
      ])
    case 'ParseError':
      return new GenerationIssuesError([
        issue(
          'sdk-parse-failed',
          error.message,
          { kind: 'openapi', pointer: error.pointer },
          causeDetails(error),
        ),
      ])
    case 'TemplateRegistrationError':
      return new GenerationIssuesError([
        issue(
          'sdk-template-registration-failed',
          error.message,
          { kind: 'unknown' },
          causeDetails(error),
        ),
      ])
    case 'ArtifactGenerationError':
      // Artifact validation fails with the complete issue list as its cause.
      // Keep the issues separate instead of one issue whose message joins them.
      if (
        error.cause instanceof GenerationIssuesError &&
        error.cause.issues.length > 0
      ) {
        return error.cause
      }
      return new GenerationIssuesError([
        issue(
          'sdk-artifact-generation-failed',
          error.message,
          { kind: 'artifact' },
          causeDetails(error),
        ),
      ])
    case 'ArtifactWriteError':
      return new GenerationIssuesError([
        issue(
          'sdk-artifact-write-failed',
          error.message,
          { artifactPath: error.outputPath, kind: 'artifact' },
          causeDetails(error),
        ),
      ])
    case 'OutputProcessorError':
      return new GenerationIssuesError([
        issue(
          'sdk-output-processor-failed',
          error.message,
          { artifactPath: error.command, kind: 'artifact' },
          causeDetails(error),
        ),
      ])
    case 'UnexpectedGeneratorError':
      return new GenerationIssuesError([
        issue(
          'sdk-generation-failed',
          error.message,
          { kind: 'unknown' },
          causeDetails(error),
        ),
      ])
    default:
      return assertNever(error)
  }
}
