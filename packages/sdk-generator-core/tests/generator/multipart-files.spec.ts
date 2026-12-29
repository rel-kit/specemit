/**
 * Regression for file fields of multipart request bodies (issue #42). A
 * `format: binary` property was typed and validated as `string`, so a `Blob`
 * or `File` was rejected and a string went out as a text part with no
 * filename or content type.
 *
 * The spec generates the SDK for `multipart-accepts-files.json`, calls the
 * generated methods against a recording `fetch` and inspects the `FormData`
 * that was sent. A file field takes a `Blob` or `File` (sent as a file part),
 * the SDK's base64 wrapper `{ base64, filename, contentType }` (decoded into a
 * file part) or a plain string (sent as text, as before); arrays take the same
 * values. The input type is inferred from the validator, so the emitted
 * validator text is what the TypeScript type follows. A nullable file field,
 * an OpenAPI 3.1 field declared by `contentMediaType` or
 * `contentEncoding: binary` without `type`, and the fields of a body composed
 * with `allOf` are file fields too.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  settle,
  withRuntimeSdk,
  type UploadsSdk,
} from './runtime-harness'

/** Fixture with an inline multipart body and one that references a component. */
const fixture = 'multipart-accepts-files.json'

/** Bytes of the files the spec uploads. */
const pdf = new TextEncoder().encode('%PDF-1.4\n')

/**
 * Answer every request with an empty 204.
 * @returns The response the stubbed transport resolves with.
 */
const noContent = () => new Response(null, { status: 204 })

it.live(
  'sends a File, a Blob and the base64 wrapper as file parts',
  () =>
    withRuntimeSdk<UploadsSdk>(fixture, ({ module, source }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(module, noContent)
        const file = new File([pdf], 'receipt.pdf', { type: 'application/pdf' })
        const inline = {
          base64: 'JVBERi0xLjQK',
          filename: 'scan.pdf',
          contentType: 'application/pdf',
        }
        yield* Effect.promise(() =>
          sdk.uploads.uploadAttachment({
            body: { attachment: file, pages: [file, inline], note: 'March' },
          }),
        )
        yield* Effect.promise(() =>
          sdk.uploads.uploadDocument({
            body: {
              file: new Blob([pdf], { type: 'image/png' }),
              purpose: 'kyc',
            },
          }),
        )
        const [attachment, document] = requests.map(({ body }) =>
          body instanceof FormData ? body : new FormData(),
        )
        const sent = attachment?.get('attachment')
        expect(sent).toBeInstanceOf(File)
        expect(sent instanceof File && [sent.name, sent.type]).toEqual([
          'receipt.pdf',
          'application/pdf',
        ])
        const pages = attachment?.getAll('pages') ?? []
        expect(pages.map((page) => page instanceof File && page.name)).toEqual([
          'receipt.pdf',
          'scan.pdf',
        ])
        const decoded = pages[1]
        expect(decoded instanceof File && decoded.size).toBe(pdf.byteLength)
        expect(attachment?.get('note')).toBe('March')
        // The referenced component gets the same treatment for this operation.
        const blob = document?.get('file')
        expect(blob instanceof Blob && blob.type).toBe('image/png')
        expect(document?.get('purpose')).toBe('kyc')
        expect(requests[0]?.headers.get('Content-Type')).toBeNull()
        expect(source('resources/uploads/uploads.schemas.ts')).toContain(
          '"attachment": z.union([z.instanceof(Blob), z.strictObject({ base64: z.string(), filename: z.string().optional(), contentType: z.string().optional() }), z.string()])',
        )
      }),
    ),
  60_000,
)

it.live(
  'keeps accepting a plain string and rejects other values',
  () =>
    withRuntimeSdk<UploadsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(module, noContent)
        yield* Effect.promise(() =>
          sdk.uploads.uploadAttachment({
            body: { attachment: 'JVBERi0xLjQK' },
          }),
        )
        const [body] = requests.map((request) => request.body)
        expect(body instanceof FormData && body.get('attachment')).toBe(
          'JVBERi0xLjQK',
        )
        const rejected = yield* settle(() =>
          sdk.uploads.uploadAttachment({ body: { attachment: 42 } }),
        )
        expect(rejected.invalid?.name).toBe('ZodError')
        expect(rejected.invalid?.issues[0]?.path).toEqual([
          'body',
          'attachment',
        ])
        expect(requests).toHaveLength(1)
      }),
    ),
  60_000,
)

it.live(
  'treats nullable, untyped 3.1 and allOf-composed fields as files',
  () =>
    withRuntimeSdk<UploadsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(module, noContent)
        const file = new File([pdf], 'scan.pdf', { type: 'application/pdf' })
        yield* Effect.promise(() =>
          sdk.uploads.uploadScan({
            body: { cover: file, raw: file, bytes: file, encoded: 'aGk=' },
          }),
        )
        yield* Effect.promise(() =>
          sdk.uploads.uploadScan({ body: { cover: null } }),
        )
        yield* Effect.promise(() =>
          sdk.uploads.uploadComposed({
            body: { file, purpose: 'kyc', thumbnail: file },
          }),
        )
        const [scan, , composed] = requests.map(({ body }) =>
          body instanceof FormData ? body : new FormData(),
        )
        const names = (form: FormData | undefined, fields: string[]) =>
          fields.map((field) => {
            const part = form?.get(field)
            return part instanceof File ? part.name : part
          })
        expect(names(scan, ['cover', 'raw', 'bytes', 'encoded'])).toEqual([
          'scan.pdf',
          'scan.pdf',
          'scan.pdf',
          // base64 text with a media type is text, not a file field.
          'aGk=',
        ])
        expect(names(composed, ['file', 'purpose', 'thumbnail'])).toEqual([
          'scan.pdf',
          'kyc',
          'scan.pdf',
        ])
        // Required names of every allOf member still apply.
        const partial = yield* settle(() =>
          sdk.uploads.uploadComposed({ body: { file, purpose: 'kyc' } }),
        )
        expect(partial.invalid?.issues[0]?.path).toEqual(['body', 'thumbnail'])
        const encoded = yield* settle(() =>
          sdk.uploads.uploadScan({ body: { encoded: file } }),
        )
        expect(encoded.invalid?.issues[0]?.path).toEqual(['body', 'encoded'])
      }),
    ),
  60_000,
)
