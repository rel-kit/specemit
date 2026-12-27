import type {
  ArtifactGenerationError,
  ArtifactWriteError,
  ConfigError,
  GenerationIssueFailure,
  OpenApiInputError,
  OutputProcessorError,
  ParseError,
  TemplateRegistrationError,
  UnexpectedGeneratorError,
} from './GeneratorErrors'

/**
 * Generator error stage contract used by portable generator contracts.
 */
export type GeneratorErrorStage =
  | 'artifact-planning'
  | 'artifact-writing'
  | 'blocking-issues'
  | 'configuration'
  | 'input'
  | 'output-processing'
  | 'parse'
  | 'templates'
  | 'unexpected'

/**
 * Generator error contract used by portable generator contracts.
 */
export type GeneratorError =
  | ArtifactGenerationError
  | ArtifactWriteError
  | ConfigError
  | GenerationIssueFailure
  | OpenApiInputError
  | OutputProcessorError
  | ParseError
  | TemplateRegistrationError
  | UnexpectedGeneratorError
