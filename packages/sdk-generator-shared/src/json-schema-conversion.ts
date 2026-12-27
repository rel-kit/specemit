/**
 * Converts one JSON Schema object into a Zod module and TypeScript
 * declarations, both named `Schema`, with the exact options the docs app's
 * `/format-schema` route has always used. The route and the CLI `schema`
 * command call `convertJsonSchema`; a converter that throws or rejects is
 * reported once as `JsonSchemaConversionError` naming the failed target. No
 * file system or network access is involved.
 */
import type {
  JsonSchemaConversion,
  JsonSchemaConversionTarget,
} from './json-schema-conversion.types'
export type {
  JsonSchemaConversion,
  JsonSchemaConversionTarget,
} from './json-schema-conversion.types'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import { compile } from 'json-schema-to-typescript'
import { jsonSchemaToZod } from 'json-schema-to-zod'
import { observeOperation } from './observability'
import type { JsonObject } from './generator/artifact-workflows/types'

/** A converter rejected the schema or failed while generating source. */
export class JsonSchemaConversionError extends Data.TaggedError(
  'JsonSchemaConversionError',
)<{
  /** The converter that failed: `zod` runs first, then `typescript`. */
  readonly target: JsonSchemaConversionTarget

  /** Normalized converter failure; may quote parts of the caller's schema. */
  readonly cause: Error
}> {}

/**
 * Normalize a converter failure without losing the original value.
 * @typeParam Thrown - Whatever the third-party converter threw or rejected with.
 * @param target - The converter that failed.
 * @param cause - The thrown or rejected value.
 * @returns The typed failure; non-`Error` values are wrapped with the original kept as `cause`.
 */
const conversionFailure = <Thrown>(
  target: JsonSchemaConversionTarget,
  cause: Thrown,
) =>
  new JsonSchemaConversionError({
    target,
    cause:
      cause instanceof Error
        ? cause
        : new Error(`JSON Schema to ${target} conversion failed.`, { cause }),
  })

/**
 * Convert a JSON Schema object to a Zod module and TypeScript declarations.
 * @param schema - A JSON Schema object (draft 4 to 7 keywords); the caller has already checked it is an object.
 * @returns A lazy `{ ts, zod }` pair; fails with `JsonSchemaConversionError` when either converter throws or rejects.
 * @example
 * ```ts
 * const { ts, zod } = yield* convertJsonSchema({ type: 'object', properties: { name: { type: 'string' } } })
 * ```
 */
export const convertJsonSchema = Effect.fn('schema.convert')(
  (schema: JsonObject) =>
    observeOperation(
      'schema.convert',
      Effect.gen(function* () {
        const zod = yield* Effect.try({
          // Both converters accept loose JSON Schema objects and throw on shapes they cannot express.
          try: () =>
            jsonSchemaToZod(schema as Parameters<typeof jsonSchemaToZod>[0], {
              module: 'esm',
              name: 'Schema',
            }),
          catch: (cause) => conversionFailure('zod', cause),
        })
        const ts = yield* Effect.tryPromise({
          try: () =>
            compile(schema as Parameters<typeof compile>[0], 'Schema', {
              bannerComment: '',
            }),
          catch: (cause) => conversionFailure('typescript', cause),
        })
        return { ts, zod } satisfies JsonSchemaConversion
      }),
      'Debug',
    ),
)
