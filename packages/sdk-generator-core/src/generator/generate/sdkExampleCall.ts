/**
 * Chooses and reshapes the real generated call shown in SDK documentation.
 * The README (`oop.ts`), the Markdown and MDX configuration docs
 * (`docs/artifacts.ts`) and the docs preview (`docs/preview.ts`) used to print
 * a fixed `sdk.api.pet.getPetById(...)` sample, which does not exist in most
 * generated clients. Each of them now passes its own operations and its own
 * call renderer to `chooseSdkExampleCall`, and builds its example lines from
 * the returned accessor and call. Everything here is pure string work; when a
 * client has no operations the raw `sdk.client` helper is used instead.
 */
import type { SdkExampleCall, SdkExampleCost } from './sdkExampleCall.types'
export type { SdkExampleCall, SdkExampleCost } from './sdkExampleCall.types'

/** Opening of every rendered usage call. */
const resultBinding = 'const result = await '

/** Example used when the generated client has no resource methods. */
export const fallbackSdkExampleCall: SdkExampleCall = {
  resourcePath: 'sdk.client',
  callLines: [`${resultBinding}sdk.client.get('/resource');`],
}

/**
 * Read the resource accessor out of a rendered call.
 * @param callLines - Rendered call lines, starting with `const result = await sdk...(`.
 * @returns The accessor without the method name, or `sdk.client` when the line has another shape.
 */
const resourcePathOf = (callLines: readonly string[]): string => {
  const accessor = /await (sdk(?:\.[\w$]+)+)\.[\w$]+\(/.exec(callLines[0] ?? '')
  return accessor?.[1] ?? fallbackSdkExampleCall.resourcePath
}

/**
 * Choose the shortest safe operation and render it as the documentation example.
 * @typeParam T - The caller's operation representation.
 * @param operations - Operations the generated client exposes, in a stable order.
 * @param cost - Reads the method and input count of one operation.
 * @param render - Renders one operation as `const result = await sdk...;` lines.
 * @returns The example for a `GET` operation with the fewest inputs, else the operation with the fewest inputs, else `fallbackSdkExampleCall`.
 */
export const chooseSdkExampleCall = <T>(
  operations: readonly T[],
  cost: (operation: T) => SdkExampleCost,
  render: (operation: T) => readonly string[],
): SdkExampleCall => {
  const rank = (operation: T): number => {
    const { inputs, method } = cost(operation)
    return inputs + (method.toUpperCase() === 'GET' ? 0 : 1000)
  }
  const [chosen] = [...operations].sort(
    (left, right) => rank(left) - rank(right),
  )
  if (chosen === undefined) return fallbackSdkExampleCall
  const callLines = render(chosen)
  if (!callLines[0]?.startsWith(resultBinding)) return fallbackSdkExampleCall
  return { resourcePath: resourcePathOf(callLines), callLines }
}

/**
 * Extract the code lines of a rendered `@example` comment block.
 * @param commentLines - Lines such as `@example`, a fence, the call and a closing fence.
 * @returns The lines between the fences, or none when there is no fenced block.
 */
export const exampleCodeLines = (commentLines: readonly string[]): string[] => {
  const start = commentLines.indexOf('```ts')
  const end = commentLines.lastIndexOf('```')
  return start >= 0 && end > start ? commentLines.slice(start + 1, end) : []
}

/**
 * Rewrite how the example call's result is bound.
 * @param example - The chosen example.
 * @param binding - Variable name for the result, or an empty string to await without binding.
 * @param indent - Spaces added before every line.
 * @returns The call lines with the new binding and indentation.
 */
export const sdkExampleLines = (
  example: SdkExampleCall,
  binding: string,
  indent = 0,
): string[] => {
  const opening = binding ? `const ${binding} = await ` : 'await '
  return example.callLines.map(
    (line, index) =>
      ' '.repeat(indent) +
      (index === 0 ? line.replace(resultBinding, opening) : line),
  )
}

/**
 * Add a per-request options argument to the example call.
 * @param example - The chosen example.
 * @param options - TypeScript object literal passed as the second argument.
 * @returns The call text with the options argument, awaiting without a binding.
 */
export const sdkExampleWithOptions = (
  example: SdkExampleCall,
  options: string,
): string => {
  const call = sdkExampleLines(example, '').join('\n')
  if (call.endsWith('();')) return `${call.slice(0, -3)}({}, ${options});`
  return `${call.slice(0, -2)}, ${options});`
}
