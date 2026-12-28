/**
 * Spec for `toGenerationIssuesError`, the boundary that turns the generator's
 * typed errors into the public `GenerationIssuesError`: each error tag maps
 * to a stable issue code, an existing issue list passes through unchanged, and
 * a rejected artifact set keeps one issue per finding.
 */
import { describe, expect, it } from '@effect/vitest'

import { GenerationIssuesError } from '@specemit/sdk-generator-shared/types/issues'
import {
  ArtifactGenerationError,
  ArtifactWriteError,
  ConfigError,
  GenerationIssueFailure,
  OpenApiInputError,
  OutputProcessorError,
  ParseError,
  TemplateRegistrationError,
  UnexpectedGeneratorError,
  toGenerationIssuesError,
  toGeneratorErrorMessage,
} from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

describe('GeneratorErrors', () => {
  it('maps typed generator errors to blocking generation issues', () => {
    const error = new OpenApiInputError({
      cause: new Error('missing file'),
      input: 'fixtures/missing.json',
      message: 'Unable to load OpenAPI input.',
      reason: 'input-resolution-failed',
      stage: 'input',
    })

    const mapped = toGenerationIssuesError(error)

    expect(mapped).toBeInstanceOf(GenerationIssuesError)
    expect(mapped.issues).toEqual([
      {
        blocking: true,
        code: 'sdk-openapi-input-failed',
        details: {
          cause: 'missing file',
          reason: 'input-resolution-failed',
          stage: 'input',
          tag: 'OpenApiInputError',
        },
        message: 'Unable to load OpenAPI input.',
        severity: 'error',
        sourceLocation: {
          filePath: 'fixtures/missing.json',
          kind: 'openapi',
        },
      },
    ])
  })

  it('preserves existing GenerationIssuesError instances', () => {
    const existing = new GenerationIssuesError([
      {
        blocking: true,
        code: 'existing',
        message: 'Existing issue.',
        severity: 'error',
        sourceLocation: { kind: 'unknown' },
      },
    ])

    expect(toGenerationIssuesError(existing)).toBe(existing)
  })

  it('maps every internal error tag to a stable issue code', () => {
    const errors = [
      new ConfigError({
        cause: 'bad config',
        message: 'Bad config.',
        reason: 'config-validation-failed',
        stage: 'configuration',
      }),
      new ParseError({
        cause: 'bad spec',
        message: 'Bad spec.',
        reason: 'parse-failed',
        stage: 'parse',
      }),
      new GenerationIssueFailure({
        issues: [],
        reason: 'blocking-issues',
        stage: 'blocking-issues',
      }),
      new TemplateRegistrationError({
        cause: 'bad template',
        message: 'Bad template.',
        reason: 'template-registration-failed',
        stage: 'templates',
      }),
      new ArtifactGenerationError({
        cause: 'bad artifact',
        message: 'Bad artifact.',
        reason: 'artifact-planning-failed',
        stage: 'artifact-planning',
      }),
      new ArtifactWriteError({
        cause: 'bad write',
        message: 'Bad write.',
        outputPath: '/tmp/sdk',
        reason: 'artifact-write-failed',
        stage: 'artifact-writing',
      }),
      new OutputProcessorError({
        cause: 'bad processor',
        command: 'prettier',
        message: 'Bad processor.',
        reason: 'output-processor-spawn-failed',
        stage: 'output-processing',
      }),
      new UnexpectedGeneratorError({
        cause: 'unknown',
        message: 'Unknown failure.',
        reason: 'programmer-defect',
        stage: 'unexpected',
      }),
    ]

    expect(
      errors.map((error) => toGenerationIssuesError(error).issues[0]?.code),
    ).toEqual([
      'sdk-config-failed',
      'sdk-parse-failed',
      'sdk-generation-issues',
      'sdk-template-registration-failed',
      'sdk-artifact-generation-failed',
      'sdk-artifact-write-failed',
      'sdk-output-processor-failed',
      'sdk-generation-failed',
    ])
  })

  it('keeps the issues of rejected artifacts separate', () => {
    const issues = [1, 2].map((index) => ({
      blocking: true,
      code: 'invalid-generated-artifact',
      message: `Duplicate identifier 'Name${index}'.`,
      severity: 'error' as const,
    }))
    const mapped = toGenerationIssuesError(
      new ArtifactGenerationError({
        cause: new GenerationIssuesError(issues),
        message: 'SDK generation failed with blocking issues.',
        reason: 'artifact-planning-failed',
        stage: 'artifact-planning',
      }),
    )

    expect(mapped.issues).toEqual(issues)
  })

  it('creates useful messages for unknown causes', () => {
    expect(toGeneratorErrorMessage('plain failure')).toBe('plain failure')
    expect(toGeneratorErrorMessage({ reason: 'opaque' })).toBe(
      'Unexpected SDK generation failure.',
    )
  })
})
