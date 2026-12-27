/**
 * Reads what the generated-target pages need from the output folder, which is
 * never written: SDK sources and README, the MCP `.env.example` and its tools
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
import type { ManifestTargetRecord } from '../manifest/manifest.types'
import { McpOptionsBlock } from '../targets/mcp.schemas'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { ComposeInput, PreviewDeps, PreviewFile } from './preview.types'

/**
 * Read one generated file as text.
 * @param deps - Platform services.
 * @param input - Output folder.
 * @param target - Target folder name.
 * @param file - Path relative to the target folder.
 * @returns The text; `UsageError` naming the file when it is missing.
 */
export const readGenerated = (
  deps: PreviewDeps,
  input: ComposeInput,
  target: string,
  file: string,
) =>
  deps.fs.readFileString(deps.path.join(input.outDir, target, file)).pipe(
    Effect.mapError(
      () =>
        new UsageError({
          detail: `${input.outDisplay}/${target}/${file} is listed in the manifest but cannot be read; regenerate with \`specemit generate\`.`,
        }),
    ),
  )

/** The `mcp` manifest options: the config block plus `baseUrl`, which the manifest stores as `null` when unset. */
const McpManifestOptions = Schema.Struct({
  ...McpOptionsBlock.fields,
  baseUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
})

/**
 * Rebuild the MCP tools from the normalized document the manifest records.
 * @param deps - Platform services, `SpecSource` and `McpTarget`.
 * @param input - Output folder and manifest.
 * @param record - The manifest's `mcp` record.
 * @returns The tools, or none when no normalized document is in the output or it cannot be loaded.
 */
export const mcpTools = (
  deps: PreviewDeps,
  input: ComposeInput,
  record: ManifestTargetRecord,
) =>
  Effect.gen(function* () {
    const { canonicalSha256 } = input.manifest.source
    const candidates = (['openapi', 'scalar'] as const).flatMap((target) =>
      (input.manifest.targets[target]?.files ?? [])
        .filter(
          (file) =>
            file.sha256 === canonicalSha256 && file.path.endsWith('.json'),
        )
        .map((file) => deps.path.join(input.outDir, target, file.path)),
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
    const definition = yield* deps.mcp.definition(loaded.canonical, options)
    return Option.some(mcpToolViews(definition))
  }).pipe(
    // The tools table is best effort: the page explains how to get it when this fails.
    Effect.orElseSucceed(() => Option.none()),
  )

/**
 * Read and flatten the Postman collection.
 * @param deps - Platform services.
 * @param input - Output folder.
 * @param file - Collection path relative to `postman/`.
 * @returns The collection name and requests.
 */
export const postmanCollection = (
  deps: PreviewDeps,
  input: ComposeInput,
  file: string,
) =>
  readGenerated(deps, input, 'postman', file).pipe(
    Effect.flatMap((text) =>
      Schema.decodeUnknownEffect(
        Schema.fromJsonString(Schema.Record(Schema.String, Schema.Json)),
      )(text).pipe(
        Effect.mapError(
          () =>
            new UsageError({
              detail: `${input.outDisplay}/postman/${file} is not valid JSON; regenerate it.`,
            }),
        ),
      ),
    ),
    Effect.map((collection) => {
      const name = objectValue(collection.info).name
      return {
        name: typeof name === 'string' ? name : undefined,
        requests: postmanRequestViews(collection),
      }
    }),
  )

/**
 * Copies of every file a target lists, under a site folder.
 * @param input - Output folder and manifest.
 * @param target - Target name.
 * @param into - Site folder, such as `content` or `public/assets/scalar`.
 * @param skip - Paths to leave out.
 * @returns Copy entries.
 */
export const copies = (
  input: ComposeInput,
  target: keyof ManifestDocument['targets'],
  into: string,
  skip: ReadonlySet<string> = new Set(),
): PreviewFile[] =>
  (input.manifest.targets[target]?.files ?? [])
    .filter((file) => !skip.has(file.path))
    .map((file) => ({
      path: `${into}/${file.path}`,
      copyFrom: `${input.outDir}/${target}/${file.path}`,
    }))
