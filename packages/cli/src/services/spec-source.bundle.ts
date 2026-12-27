/**
 * External `$ref` handling for `SpecSource`. It parses the raw document once
 * to find `$ref`s that point outside it. With none, the raw bytes go to the
 * canonical pipeline untouched. With some and bundling on, `$RefParser.bundle`
 * inlines them, reading every referenced file or URL through the platform
 * `FileSystem` and `HttpClient` (headers are sent only to the specification's
 * own origin), and the bundle keeps the source's format, so a YAML document
 * is still reported as `openapi-yaml`. With bundling off, or for stdin (which has no base location),
 * the run fails with a diagnostic naming each external reference.
 */
import $RefParser, { type FileInfo } from '@apidevtools/json-schema-ref-parser'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Predicate from 'effect/Predicate'
import { stringify as stringifyYaml } from 'yaml'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { parseSpecificationInput } from '@specemit/sdk-generator-specification'
import { SpecInvalid } from '../errors'
import type { SpecDiagnostic } from '../errors.types'
import { sourceLabel } from './spec-source.origin'
import type {
  ExternalRef,
  PreparedContent,
  RefReader,
  SpecOrigin,
} from './spec-source.types'

/**
 * Find every `$ref` that does not start with `#`.
 * @param document - Parsed specification.
 * @returns References with JSON pointers, in document order.
 */
const findExternalRefs = (document: JsonObject): ReadonlyArray<ExternalRef> => {
  const found: Array<ExternalRef> = []
  const stack: Array<{ value: JsonObject[string]; pointer: string }> = [
    { value: document, pointer: '' },
  ]
  for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
    const { value, pointer } = item
    if (!Predicate.isObject(value)) continue
    for (const [key, child] of Object.entries(value).reverse()) {
      const childPointer = `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`
      if (key === '$ref' && Predicate.isString(child) && !child.startsWith('#'))
        found.push({ ref: child, pointer: childPointer })
      else stack.push({ value: child, pointer: childPointer })
    }
  }
  return found
}

/**
 * The failure listing references that cannot be resolved.
 * @param origin - Specification origin.
 * @param refs - External references.
 * @param why - Reason they are not resolved.
 * @returns `SpecInvalid` with code `OPENAPI_EXTERNAL_REF_BLOCKED` and one diagnostic per reference.
 */
const blocked = (
  origin: SpecOrigin,
  refs: ReadonlyArray<ExternalRef>,
  why: string,
) =>
  new SpecInvalid({
    source: sourceLabel(origin),
    code: 'OPENAPI_EXTERNAL_REF_BLOCKED',
    detail: `${refs.length} external $ref${refs.length === 1 ? '' : 's'} not resolved: ${why}.`,
    diagnostics: refs.map(
      (r): SpecDiagnostic => ({
        code: 'OPENAPI_EXTERNAL_REF_BLOCKED',
        severity: 'error',
        message: `External reference "${r.ref}" is not resolved: ${why}.`,
        pointer: r.pointer,
      }),
    ),
  })

/**
 * Inline external references with `$RefParser`, reading through `read`.
 * @param origin - Specification origin, used as the base location.
 * @param document - Parsed specification.
 * @param read - Reader for referenced files and URLs.
 * @param format - The source's format; the bundle is written in the same one.
 * @returns The bundled document as JSON or YAML text.
 */
const bundle = (
  origin: SpecOrigin,
  document: JsonObject,
  read: RefReader,
  format: 'json' | 'yaml',
) =>
  Effect.gen(function* () {
    const context = yield* Effect.context<never>()
    const base =
      origin.kind === 'url'
        ? origin.url.href
        : origin.kind === 'file'
          ? origin.absolutePath
          : ''
    const bundled = yield* Effect.tryPromise({
      try: () =>
        $RefParser.bundle(base, structuredClone(document), {
          resolve: {
            file: false,
            http: false,
            specemit: {
              order: 1,
              canRead: true,
              read: (file: FileInfo) =>
                Effect.runPromiseWith(context)(read(file.url)),
            },
          },
        }),
      catch: (cause) =>
        new SpecInvalid({
          source: sourceLabel(origin),
          code: 'OPENAPI_EXTERNAL_REF_UNRESOLVED',
          detail: cause instanceof Error ? cause.message : String(cause),
          diagnostics: [],
        }),
    })
    // No anchors: shared objects are written out, so the pipeline's alias limit never applies.
    return format === 'yaml'
      ? stringifyYaml(bundled, { aliasDuplicateObjects: false, lineWidth: 0 })
      : JSON.stringify(bundled)
  })

/**
 * Prepare the bytes for canonicalization, bundling external references when allowed.
 * @param origin - Specification origin.
 * @param bytes - Exact bytes read.
 * @param shouldBundle - Whether `--no-bundle` was absent.
 * @param read - Reader for referenced files and URLs.
 * @returns The content and a filename hint for format detection.
 */
export const prepareContent = (
  origin: SpecOrigin,
  bytes: Uint8Array,
  shouldBundle: boolean,
  read: RefReader,
): Effect.Effect<PreparedContent, SpecInvalid> =>
  Effect.gen(function* () {
    const filename = origin.kind === 'stdin' ? 'stdin' : origin.display
    const parsed = yield* Effect.option(
      Effect.try(() => parseSpecificationInput({ content: bytes, filename })),
    )
    // Unparseable input goes to the canonical pipeline, which reports the parse error.
    if (Option.isNone(parsed)) return { content: bytes, filename }
    const refs = findExternalRefs(parsed.value.document)
    if (refs.length === 0) return { content: bytes, filename }
    if (!shouldBundle)
      return yield* blocked(origin, refs, '--no-bundle was passed')
    if (origin.kind === 'stdin')
      return yield* blocked(
        origin,
        refs,
        'stdin has no base location; pass a file path or URL',
      )
    const { document, format } = parsed.value
    const content = yield* bundle(origin, document, read, format)
    return { content, filename: `${filename}.bundled.${format}` }
  })
