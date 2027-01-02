/**
 * Checks that the MCP package can use the SDK package. Its tools import the
 * SDK's TypeScript source and `fetch` client, so another client or JavaScript
 * output is refused, and so is the Dockerfile, whose install could not find the
 * SDK. A run without `sdk` also needs an SDK package that was generated from
 * the same specification and grouping. Pure.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { UsageError } from '../errors'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { LayoutInput } from './run-layout.types'

/**
 * Name an option the MCP package cannot be generated with.
 * @param input - Options of the run.
 * @returns The explanation, or nothing when every option fits.
 */
const unsupportedOption = ({ sdk, mcp }: LayoutInput): string | undefined => {
  if (mcp.dockerfile)
    return 'The dockerfile option of mcp does not apply with layout: "monorepo": the image could not install the SDK package. Turn it off.'
  if (sdk.client !== 'fetch')
    return `mcp needs the SDK's fetch client with layout: "monorepo"; "sdk.client" is "${sdk.client}".`
  return sdk.language === 'typescript'
    ? undefined
    : 'mcp needs a TypeScript SDK with layout: "monorepo"; "sdk.language" is "javascript".'
}

/**
 * Tell why the SDK package on disk does not fit.
 * @param input - Options and specification of the run.
 * @param manifest - Manifest of the SDK package folder.
 * @returns The reason, or nothing when it fits.
 */
const sdkMismatch = (
  { canonical, mcp }: LayoutInput,
  manifest: Option.Option<ManifestDocument>,
): string | undefined => {
  const sdk = Option.getOrUndefined(manifest)?.targets.sdk
  if (!sdk) return 'There is no generated SDK package'
  if (sdk.canonicalSha256 !== canonical.canonicalSha256)
    return 'The SDK package was generated from another version of the specification'
  if ((sdk.options['groupBy'] ?? 'path') !== mcp.groupBy)
    return 'The SDK package groups its methods differently'
  return sdk.options['client'] === 'fetch' &&
    sdk.options['language'] === 'typescript'
    ? undefined
    : 'The SDK package was generated with another client or language'
}

/**
 * Check what the MCP package needs.
 * @param input - The run; nothing is checked when it does not write `mcp`.
 * @param manifest - Manifest of the SDK package folder.
 * @returns Success; `UsageError` (exit 2) naming the option or telling how to update the SDK package.
 */
export const checkMcpRequirements = (
  input: LayoutInput,
  manifest: Option.Option<ManifestDocument>,
): Effect.Effect<void, UsageError> => {
  if (!input.targets.includes('mcp')) return Effect.void
  const unsupported = unsupportedOption(input)
  if (unsupported) return Effect.fail(new UsageError({ detail: unsupported }))
  const mismatch = input.targets.includes('sdk')
    ? undefined
    : sdkMismatch(input, manifest)
  return mismatch
    ? Effect.fail(
        new UsageError({
          detail: `${mismatch} in ${input.outDir}. Run \`specemit generate -t sdk -t mcp\` to write both packages.`,
        }),
      )
    : Effect.void
}
