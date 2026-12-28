/**
 * The one rule for the name an OpenAPI parameter has in a tool's flat input
 * object. By default it is the camel-cased identifier of the wire name. When
 * MCP generation finds two parameters of one operation that share that
 * identifier (Twilio's `StartTime`, `StartTime<` and `StartTime>`), it records
 * the chosen name on the parameter under `x-specemit-input-name`. The MCP
 * schema builder, the served runtime and the embedded SDK parser all read the
 * name through this module, so the three agree while the wire name stays
 * exactly as the contract declares it.
 */
import { toIdentifier } from '../generate/oopUtils'
import type { JsonObject } from './types'

/** Parameter extension that carries an input name chosen during MCP generation. */
export const mcpInputNameExtension = 'x-specemit-input-name'

/**
 * Read the input name recorded on a parameter, if generation chose one.
 * @param parameter - OpenAPI parameter object, possibly carrying the extension.
 * @returns The recorded name, or `undefined` when the default identifier applies.
 */
export const declaredMcpInputName = (
  parameter: JsonObject,
): string | undefined => {
  const declared = parameter[mcpInputNameExtension]
  return typeof declared === 'string' && declared.length > 0
    ? declared
    : undefined
}

/**
 * Name of a parameter in the tool's flat input object.
 * @param parameter - OpenAPI parameter object with its wire `name`.
 * @returns The recorded input name, otherwise the identifier derived from the wire name.
 */
export const mcpInputName = (parameter: JsonObject): string =>
  declaredMcpInputName(parameter) ??
  toIdentifier(String(parameter.name), 'parameter')
