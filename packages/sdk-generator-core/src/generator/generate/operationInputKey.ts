/**
 * Names the key one operation parameter has in the input object of a generated
 * resource method. `oop.ts` uses it to build the method's input validator and
 * to read `data.<key>` in the method body; `exampleInput.ts` uses it so the
 * `@example` of a method, the README and the docs pages show the same keys the
 * validator accepts. A request body is always `body`, whatever its media type,
 * so a form or multipart body is not shown under the parser's internal
 * `formData` name. Pure and synchronous.
 */
import { toIdentifier } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import type { OperationParameter } from '../../openapi/index'

/**
 * Name the input key of one parameter of a generated method.
 * @param parameter - Parsed parameter; `in` tells a request body from a path, query, header or cookie value.
 * @returns `body` for a JSON, form or multipart request body, otherwise the parameter's name as a TypeScript identifier.
 */
export const operationInputKey = (parameter: OperationParameter): string =>
  parameter.in === 'body' || parameter.in === 'formData'
    ? 'body'
    : toIdentifier(parameter.name, parameter.prop || 'parameter')
