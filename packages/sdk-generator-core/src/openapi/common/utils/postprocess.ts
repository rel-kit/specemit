import type { Model, Operation, OperationParameter, Service } from '../../index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { hasBlockingIssues } from '@specemit/sdk-generator-shared/types/issues'
import { sort } from '../../../utils/core/sort'
import {
  collectPublicNameCollisions,
  normalizePublicName,
  resolvePublicName,
  resolvePublicNameCollisions,
  unique,
} from '../../../utils/core/unique'
import { operationPointer } from '../parser/parseLocation'
import { assignSdkResourcePaths } from '../../../generator/generate/nestedResourceNames'
import { applySdkGrouping } from '../../../generator/generate/tagGrouping'
import {
  defaultSdkGrouping,
  methodRenameCode,
  type SdkGrouping,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping'
import { inheritedResourceOperationNames } from './inheritedOperationNames'
import {
  disambiguateOperationParameters,
  parameterRenameIssue,
} from './parameterNames'

/**
 * Build operation name state while retaining the SDK generation conventions.
 * @returns The `Map<string, number>` result.
 */
const createOperationNameState = (): Map<string, number> =>
  new Map(
    inheritedResourceOperationNames.map((name) => [
      normalizePublicName(name),
      1,
    ]),
  )

/**
 * Build export validation state while retaining the SDK generation conventions.
 * @param issues - Ordered generation diagnostics retaining their stable public shapes.
 * @returns The `ClientExportValidationState` result.
 */
const createExportValidationState = (
  issues: readonly GenerationIssue[],
): NonNullable<Client['exportValidation']> => ({
  hasBlockingIssues: hasBlockingIssues(issues),
  missingArtifacts: [],
  missingExports: [],
  requiredArtifacts: [],
  requiredExports: [],
  validated: false,
})

/**
 * Post process client
 * @param client Client object with all the models, services, etc.
 * @param grouping How operations are arranged into resources; `tag` stamps each tagged operation with its group before the resource paths are chosen.
 * @returns The `Client` result.
 */
export function postProcessClient(
  client: Client,
  grouping: SdkGrouping = defaultSdkGrouping,
): Client {
  const issues = [...(client.issues ?? [])]
  collectPublicTypeNameCollisionIssues(client, issues)

  /**
   * Services for SDK generation.
   */
  const services = client.services.map((service) =>
    postProcessService(service, issues),
  )
  issues.push(...applySdkGrouping(services, grouping))
  issues.push(...assignSdkResourcePaths(services))

  return {
    ...client,
    exportValidation:
      client.exportValidation ?? createExportValidationState(issues),
    issues,
    models: client.models.map((model) => postProcessModel(model)),
    services,
    types: {},
  }
}

/**
 * Collect public type name collision issues for SDK generation.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param issues - Ordered generation diagnostics retaining their stable public shapes.
 * @returns Completion after the synchronous state change or validation.
 */
const collectPublicTypeNameCollisionIssues = (
  client: Client,
  issues: GenerationIssue[],
): void => {
  /**
   * Model resolutions for SDK generation.
   */
  const modelResolutions = resolvePublicNameCollisions(
    client.models.map((model) => model.name),
  )
  collectPublicNameCollisions(modelResolutions).forEach((collision) => {
    issues.push({
      blocking: true,
      code: 'public-type-name-collision',
      message: `Type export name "${collision.originalNames[0]}" collides after normalization. Rename one of these schemas before SDK export: ${collision.originalNames.join(', ')}.`,
      severity: 'error',
      sourceLocation: {
        kind: 'schema',
        schemaName: collision.originalNames[0],
      },
    })
  })
}

/**
 * Post process model for SDK generation.
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `Model` result.
 */
const postProcessModel = (model: Model): Model => ({
  ...model,
  $refs: model.$refs.filter((value, index, arr) => unique(value, index, arr)),
  enum: model.enum.filter(
    (value, index, arr) =>
      arr.findIndex((item) => item.value === value.value) === index,
  ),
  enums: model.enums.filter(
    (value, index, arr) =>
      arr.findIndex((item) => item.name === value.name) === index,
  ),
  imports: model.imports
    .filter(
      (value, index, arr) => unique(value, index, arr) && value !== model.name,
    )
    .sort(sort),
})

/**
 * Post process service for SDK generation.
 * @param service - Selected parsed service and its operation group.
 * @param issues - Ordered generation diagnostics retaining their stable public shapes.
 * @returns The `Service` result.
 */
const postProcessService = (
  service: Service,
  issues: GenerationIssue[],
): Service => {
  const clone = { ...service }
  clone.operations = postProcessServiceOperations(clone, issues)
  clone.operations.forEach((operation) => {
    clone.imports.push(...operation.imports)
  })
  clone.imports = clone.imports.filter(unique).sort(sort)
  return clone
}

/**
 * Post process service operations for SDK generation.
 * @param service - Selected parsed service and its operation group.
 * @param issues - Ordered generation diagnostics retaining their stable public shapes.
 * @returns The `Operation[]` result.
 */
const postProcessServiceOperations = (
  service: Service,
  issues: GenerationIssue[],
): Operation[] => {
  const usedNames = createOperationNameState()

  return service.operations.map((operation) => {
    const clone = dedupeOperationParameterNames({ ...operation }, issues)

    // Parse the service parameters and successes, very similar to how we parse
    // properties of models. These methods will extend the type if needed.
    clone.imports.push(
      ...clone.parameters.flatMap((parameter) => parameter.imports),
    )

    /**
     * Success responses for SDK generation.
     */
    const successResponses = clone.responses.filter((response) =>
      response.responseTypes.includes('success'),
    )
    clone.imports.push(...successResponses.flatMap((result) => result.imports))

    const resolvedName = resolvePublicName(clone.name, usedNames)
    if (resolvedName.hasCollision) {
      issues.push({
        blocking: false,
        code: methodRenameCode,
        message: `Resolved duplicate operation export name "${resolvedName.originalName}" as "${resolvedName.publicName}".`,
        severity: 'warning',
        sourceLocation: {
          kind: 'operation',
          operationId: clone.id ?? undefined,
          operationName: resolvedName.originalName,
          pointer: operationPointer(clone.path, clone.method),
        },
      })
      clone.name = resolvedName.publicName
    }

    return clone
  })
}

/**
 * Give the parameters of an operation distinct input names and report the renames.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @param issues - Receives one warning when a parameter was renamed; see `parameterNames.ts`.
 * @returns The operation with every parameter list carrying the chosen names.
 */
const dedupeOperationParameterNames = (
  operation: Operation,
  issues: GenerationIssue[],
): Operation => {
  const { names, renames } = disambiguateOperationParameters(
    operation.parameters,
    operation.parametersBody,
  )
  if (!renames.length) return operation
  issues.push(parameterRenameIssue(operation, renames))
  // Each list holds the same parameter objects, so one lookup renames all.
  const renamed = new Map(
    [...names].map(([parameter, name]) => [parameter, { ...parameter, name }]),
  )

  /**
   * Replace for SDK generation.
   * @param parameters - Parameter declarations or parsed values used to construct the operation.
   * @returns The `OperationParameter[]` result.
   */
  const replace = (parameters: OperationParameter[]): OperationParameter[] =>
    parameters.map((parameter) => renamed.get(parameter) ?? parameter)

  return {
    ...operation,
    parameters: replace(operation.parameters),
    parametersCookie: replace(operation.parametersCookie),
    parametersForm: replace(operation.parametersForm),
    parametersHeader: replace(operation.parametersHeader),
    parametersPath: replace(operation.parametersPath),
    parametersQuery: replace(operation.parametersQuery),
  }
}
