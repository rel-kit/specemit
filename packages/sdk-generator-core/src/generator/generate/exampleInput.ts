/**
 * Builds the input object shown in a generated example call. `examples.ts`
 * collects one example value per operation parameter (from the contract's
 * `example`/`examples`, or sampled from the schema) and hands them here; this
 * module gives each value the key the generated method's validator expects
 * (`operationInputKey.ts`, so a form or multipart body is `body`) and repairs
 * it against the parameter's schema with `exampleConformance.ts`.
 *
 * A whole-body binary upload is shown as the base64 wrapper the method takes.
 * A value that cannot be produced at all is left out. Pure and synchronous.
 */
import type { Operation, OperationParameter } from '../../openapi/index'
import { conformExample } from './exampleConformance'
import type {
  ExampleContext,
  ExampleInput,
  ExampleValues,
} from './exampleConformance.types'
import { cleanMediaType, requestMediaNode } from './operationContract'
import type { ContractValue } from './operationContract.types'
import { operationInputKey } from './operationInputKey'
import { declaredParameter } from './parameterEncodings'

/** Base64 of the text `hello`, shown for a binary request body. */
const sampleBase64 = 'aGVsbG8='

/**
 * Tell whether a parameter is the operation's request body.
 * @param parameter - Parsed parameter.
 * @returns True for a JSON, form, multipart or binary body.
 */
const isBody = (parameter: OperationParameter): boolean =>
  parameter.in === 'body' || parameter.in === 'formData'

/**
 * Find the schema that validates one operation input.
 * @param context - Contract and sampler of the example.
 * @param operation - Parsed operation the parameter belongs to.
 * @param parameter - Parsed parameter; its `prop` is the name on the wire.
 * @returns The body's media type schema, the parameter's `schema`, or a Swagger 2 parameter itself, which carries its `type` inline; `undefined` when the contract declares none.
 */
const inputSchema = (
  context: ExampleContext,
  operation: Operation,
  parameter: OperationParameter,
): ContractValue | undefined => {
  if (isBody(parameter))
    return requestMediaNode(context.document, operation)?.schema
  const declared = declaredParameter(
    context.document,
    operation,
    parameter.prop,
    parameter.in,
  )
  return (
    declared?.schema ?? (declared?.type === undefined ? undefined : declared)
  )
}

/**
 * Build the example value of one operation input.
 * @param context - Contract and sampler of the example.
 * @param operation - Parsed operation the parameter belongs to.
 * @param parameter - Parsed parameter.
 * @param value - Documented or sampled value of the parameter.
 * @returns The base64 wrapper for a binary body, otherwise the value repaired against its schema; `undefined` when no valid value exists.
 */
const inputValue = (
  context: ExampleContext,
  operation: Operation,
  parameter: OperationParameter,
  value: ContractValue,
): ContractValue | undefined =>
  isBody(parameter) &&
  cleanMediaType(parameter.mediaType) === 'application/octet-stream'
    ? { base64: sampleBase64 }
    : conformExample(context, inputSchema(context, operation, parameter), value)

/**
 * Build the input object of an operation's example call.
 * @param context - Contract the schemas are read from, and the sampler used for replacements.
 * @param operation - Parsed operation whose parameters name the inputs.
 * @param values - Example values keyed by the parsed parameter's `name`; a parameter without a value is left out.
 * @returns The input keyed as the generated method's validator expects, with every value repaired against its schema.
 */
export const operationExampleInput = (
  context: ExampleContext,
  operation: Operation,
  values: ExampleValues,
): ExampleInput =>
  Object.fromEntries(
    operation.parameters.flatMap((parameter) => {
      const value = values[parameter.name]
      if (value === undefined) return []
      const conformed = inputValue(context, operation, parameter, value)
      return conformed === undefined
        ? []
        : [[operationInputKey(parameter), conformed]]
    }),
  )
