/**
 * Prepares the parameters of one selected operation before its tool schema is
 * built, for the contract defects that have a better answer than a skipped
 * tool. An optional parameter with no supported serialization is left out of
 * the tool (the operation still works without it). A path template variable
 * with no declared parameter, common in Postman conversions, becomes a
 * required string path parameter. Parameters that share an input identifier
 * get distinct names through `mcp-parameter-names.ts`. The adapted operation
 * is what the schema builder, the served runtime descriptor and the embedded
 * SDK all receive, so they stay consistent. Each change is reported as a
 * diagnostic. Pure: an operation that needs no change is returned as the same
 * object.
 */
import { mcpPublicParameters } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-options'
import type {
  ArtifactDiagnostic,
  ContractOperation,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { disambiguateParameterNames } from './mcp-parameter-names'
import { parameterProblem } from './mcp-parameter-support'
import type {
  AdaptationContext,
  AdaptedOperation,
} from './mcp-parameter-adaptation.types'
export type * from './mcp-parameter-adaptation.types'

/**
 * Build one diagnostic attributed to the operation.
 * @param operation - Operation the adaptation applies to.
 * @param fields - Code, severity and message.
 * @returns The diagnostic with phase `mcp-schema`, the operation id and pointer.
 */
const diagnostic = (
  operation: ContractOperation,
  fields: Pick<ArtifactDiagnostic, 'code' | 'severity' | 'message'>,
): ArtifactDiagnostic => ({
  ...fields,
  phase: 'mcp-schema',
  operationId: operation.operationId,
  pointer: operation.pointer,
})

/**
 * Leave optional parameters with no supported serialization out of the tool.
 * @param operation - Selected operation.
 * @param context - Credentials, document and whether omission is allowed.
 * @returns The operation without those parameters and a warning for each. Required and path parameters stay, so the schema builder still rejects the operation for them.
 */
const omitUnsupported = (
  operation: ContractOperation,
  context: AdaptationContext,
): AdaptedOperation => {
  if (!context.omitUnsupported) return { operation, diagnostics: [] }
  const omitted = mcpPublicParameters(operation, context.auth).filter(
    (parameter) =>
      parameter.required !== true &&
      parameter.in !== 'path' &&
      parameterProblem(context.document, parameter) !== undefined,
  )
  if (omitted.length === 0) return { operation, diagnostics: [] }
  return {
    operation: {
      ...operation,
      parameters: operation.parameters.filter(
        (parameter) => !omitted.includes(parameter),
      ),
    },
    diagnostics: omitted.map((parameter) =>
      diagnostic(operation, {
        code: 'MCP_PARAMETER_OMITTED',
        severity: 'warning',
        message: `The optional ${String(parameter.in)} parameter "${String(parameter.name)}" is left out of the tool: ${parameterProblem(context.document, parameter)?.message ?? ''}`,
      }),
    ),
  }
}

/**
 * Declare the path template variables that have no path parameter.
 * @param operation - Selected operation.
 * @returns The operation with a required string path parameter per undeclared variable, in template order, and a warning for each.
 */
const declarePathVariables = (
  operation: ContractOperation,
): AdaptedOperation => {
  const declared = new Set(
    operation.parameters
      .filter((parameter) => parameter.in === 'path')
      .map((parameter) => String(parameter.name)),
  )
  const names = [...operation.path.matchAll(/\{([^{}]+)\}/g)].map((match) =>
    String(match[1]),
  )
  const missing = [...new Set(names)].filter((name) => !declared.has(name))
  if (missing.length === 0) return { operation, diagnostics: [] }
  const synthesized: ReadonlyArray<JsonObject> = missing.map((name) => ({
    name,
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }))
  return {
    operation: {
      ...operation,
      parameters: [...operation.parameters, ...synthesized],
    },
    diagnostics: missing.map((name) =>
      diagnostic(operation, {
        code: 'MCP_PATH_PARAMETER_SYNTHESIZED',
        severity: 'warning',
        message: `The path variable "{${name}}" has no declared parameter; the tool takes it as a required string.`,
      }),
    ),
  }
}

/**
 * Give the public parameters that share an input identifier distinct names.
 * @param operation - Selected operation.
 * @param context - Credentials; parameters they own are not tool input and keep their names.
 * @returns The operation with renamed parameters carrying `x-specemit-input-name`, and a note for each rename.
 */
const renameShared = (
  operation: ContractOperation,
  context: AdaptationContext,
): AdaptedOperation => {
  const visible = mcpPublicParameters(operation, context.auth)
  const { parameters, renames } = disambiguateParameterNames(visible)
  if (renames.length === 0) return { operation, diagnostics: [] }
  const replacement = new Map(
    visible.map((parameter, index) => [
      parameter,
      parameters[index] ?? parameter,
    ]),
  )
  return {
    operation: {
      ...operation,
      parameters: operation.parameters.map(
        (parameter) => replacement.get(parameter) ?? parameter,
      ),
    },
    diagnostics: renames.map((rename) =>
      diagnostic(operation, {
        code: 'MCP_PARAMETER_NAME_DISAMBIGUATED',
        severity: 'info',
        message: `Several parameters map to the input property "${rename.sharedName}"; the ${rename.location} parameter "${rename.wireName}" is exposed as "${rename.inputName}".`,
      }),
    ),
  }
}

/**
 * Adapt one operation's parameters for tool generation.
 * @param operation - Selected operation from the canonical contract.
 * @param context - Credentials, document and whether unsupported optional parameters may be left out.
 * @returns The operation to generate from and the diagnostics describing what changed, in the order omitted, synthesized, renamed.
 */
export const adaptMcpParameters = (
  operation: ContractOperation,
  context: AdaptationContext,
): AdaptedOperation => {
  const reduced = omitUnsupported(operation, context)
  const completed = declarePathVariables(reduced.operation)
  const renamed = renameShared(completed.operation, context)
  return {
    operation: renamed.operation,
    diagnostics: [
      ...reduced.diagnostics,
      ...completed.diagnostics,
      ...renamed.diagnostics,
    ],
  }
}
