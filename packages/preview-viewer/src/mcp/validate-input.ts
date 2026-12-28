/** Checks a tool input against the tool's JSON Schema, in the browser; nothing is sent anywhere. */
import type { JsonValue, McpTool } from '../preview-data.types'

/**
 * Validate a tool input.
 * @param tool - The tool.
 * @param components - Schemas the tool's schema refers to.
 * @param input - JSON text typed by the user.
 * @returns A message saying the input is valid, or what is wrong with it.
 */
export const validateToolInput = async (
  tool: McpTool,
  components: { readonly [key: string]: JsonValue },
  input: string,
): Promise<string> => {
  try {
    const value: JsonValue = JSON.parse(input)
    const { default: Ajv } = await import('ajv/dist/2020.js')
    const validate = new Ajv({
      allErrors: true,
      strict: false,
      validateFormats: false,
    }).compile({ ...tool.inputSchema, components })
    if (validate(value)) return 'Input is valid and ready for an MCP call.'
    return (
      validate.errors
        ?.map(
          ({ instancePath, message }) =>
            `${instancePath || 'input'} ${message ?? 'is invalid'}`,
        )
        .join('\n') || 'Input is invalid.'
    )
  } catch (failure) {
    return failure instanceof Error ? failure.message : 'Input is invalid JSON.'
  }
}
