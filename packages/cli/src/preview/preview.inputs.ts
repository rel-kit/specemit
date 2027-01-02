/**
 * Reads what the generated-target views need from the output folder, which is
 * never written: the MCP `.env.example` and its tools
 * (rebuilt with `McpTarget.definition` from the normalized OpenAPI document
 * the manifest records — the `openapi/` or `scalar/` JSON whose hash equals
 * `source.canonicalSha256`), and the Postman collection. A missing generated
 * file is a usage error telling the user to regenerate (exit 2).
 */
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'
import {
  mcpToolViews,
  objectValue,
  postmanRequestViews,
} from '@specemit/sdk-generator-shared/artifact-views'
import { UsageError } from '../errors'
import { resolveMcpOptions } from '../commands/target-options'
import { withoutFormatting } from '../targets/format-files'
import type { ManifestTargetRecord } from '../manifest/manifest.types'
import type { TargetNameValue } from '../services/config-file.types'
import { JsonObjectText, McpManifestOptions } from './preview.inputs.schemas'
import { targetFolder } from './preview.packages'
import type { ComposeInput, PreviewDeps, PreviewFile } from './preview.types'

/**
 * Read one generated file as text.
 * @param deps - Platform services.
 * @param input - Output folder.
 * @param target - Target name.
 * @param file - Path relative to the target folder.
 * @returns The text; `UsageError` naming the file when it is missing.
 */
export const readGenerated = Effect.fn('PreviewSite.readGenerated')(function* (
  deps: PreviewDeps,
  input: ComposeInput,
  target: TargetNameValue,
  file: string,
) {
  const { fs, path } = deps
  const { directory, display } = targetFolder(input, target)
  return yield* fs.readFileString(path.join(directory, file)).pipe(
    Effect.mapError(
      () =>
        new UsageError({
          detail: `${display}/${file} is listed in the manifest but cannot be read; regenerate with \`specemit generate\`.`,
        }),
    ),
  )
})

/**
 * Rebuild the MCP tools from the normalized document the manifest records.
 * @param deps - Platform services, `SpecSource` and `McpTarget`.
 * @param input - Output folder and manifest.
 * @param record - The manifest's `mcp` record.
 * @returns The tools, or none when no normalized document is in the output or it cannot be loaded.
 */
export const mcpTools = Effect.fn('PreviewSite.mcpTools')(
  function* (
    deps: PreviewDeps,
    input: ComposeInput,
    record: ManifestTargetRecord,
  ) {
    const { canonicalSha256 } = input.manifest.source
    const candidates = (['openapi', 'scalar'] as const).flatMap((target) =>
      (input.manifest.targets[target]?.files ?? [])
        .filter(
          (file) =>
            file.sha256 === canonicalSha256 && file.path.endsWith('.json'),
        )
        .map((file) =>
          deps.path.join(targetFolder(input, target).directory, file.path),
        ),
    )
    const document = candidates[0]
    if (document === undefined) return Option.none()
    const decoded = yield* Schema.decodeUnknownEffect(McpManifestOptions)(
      record.options,
    )
    const { baseUrl, ...block } = decoded
    const options = resolveMcpOptions(
      { baseUrl: baseUrl ?? undefined },
      { mcp: block },
    )
    const loaded = yield* deps.specSource.load(document, {
      headers: [],
      timeout: Duration.seconds(30),
      bundle: false,
    })
    // Only the tool definition is used; the project files are discarded.
    const definition = yield* withoutFormatting(
      deps.mcp.definition(loaded.canonical, options),
    )
    return Option.some(mcpToolViews(definition))
  },
  // The tools table is best effort: the view explains how to get it when this fails.
  Effect.catch((error) =>
    Effect.logDebug('MCP tools could not be read').pipe(
      Effect.annotateLogs({ error: error._tag }),
      Effect.as(Option.none()),
    ),
  ),
)

/**
 * Read and flatten the Postman collection.
 * @param deps - Platform services.
 * @param input - Output folder.
 * @param file - Collection path relative to `postman/`.
 * @returns The collection name and requests; `UsageError` when the file is missing or not a JSON object.
 */
export const postmanCollection = Effect.fn('PreviewSite.postmanCollection')(
  function* (deps: PreviewDeps, input: ComposeInput, file: string) {
    const text = yield* readGenerated(deps, input, 'postman', file)
    const collection = yield* Schema.decodeEffect(JsonObjectText)(text).pipe(
      Effect.mapError(
        () =>
          new UsageError({
            detail: `${targetFolder(input, 'postman').display}/${file} is not valid JSON; regenerate it.`,
          }),
      ),
    )
    const name = objectValue(collection.info).name
    return {
      name: typeof name === 'string' ? name : undefined,
      requests: postmanRequestViews(collection),
    }
  },
)

/**
 * Copies of every file a target lists, under a site folder.
 * @param input - Output folder and manifest.
 * @param target - Target name.
 * @param into - Site folder, such as `scalar` or `downloads/mcp`.
 * @returns Copy entries.
 */
export const copies = (
  input: ComposeInput,
  target: TargetNameValue,
  into: string,
): PreviewFile[] =>
  (input.manifest.targets[target]?.files ?? []).map((file) => ({
    path: `${into}/${file.path}`,
    copyFrom: `${targetFolder(input, target).directory}/${file.path}`,
  }))
