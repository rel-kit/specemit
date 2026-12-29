/**
 * Source fragments for the transport features of the generated SDK that are
 * not tied to one operation: the `redirect` option and the `RedirectResult`
 * and `ResponseParseError` exports in `client.ts` and `index.ts`, the
 * `isRedirectResult` and `toBinaryPart` helpers of the shared `Resource` base,
 * and the README text for headers, response bodies, file uploads and
 * redirects. `oop.ts` splices them in next to the response validation
 * fragments from `responseValidation.ts`. The fragments are plain TypeScript
 * and Markdown text and are the same for every HTTP client variant; the
 * README names the variants that cannot hand a redirect back.
 */

/** Value names `client.ts` re-exports from the core and `index.ts` from `client.ts`. */
export const transportValueExports = ['RedirectResult', 'ResponseParseError']

/** Type names `client.ts` re-exports from the core and `index.ts` from `client.ts`. */
export const transportTypeExports = ['RedirectMode']

/** Re-exports emitted at the top of `client.ts`, after its imports. */
export const transportClientExports = `export { ApiError, ResponseParseError } from './core/ApiError';
export type { RedirectMode } from './core/ApiRequestOptions';
export { RedirectResult } from './core/ApiResult';
export type { ApiResult } from './core/ApiResult';`

/** The `redirect` property emitted into the `Config` type of `client.ts`. */
export const redirectConfigProperty = `  /** 'follow' (default) follows redirects; 'manual' hands a declared 3xx back as a RedirectResult. */
  redirect?: RedirectMode;
`

/** Statement emitted into `Client.setConfig` that applies the `redirect` option. */
export const redirectSetConfig = `    if (redirect !== undefined) {
      this.config.REDIRECT = redirect;
    }
`

/** Methods emitted into the `Resource` base class. */
export const transportResourceMethods = `  /** Tells a redirect handed back under \`redirect: 'manual'\` from a response body. */
  protected isRedirectResult(value: unknown): value is RedirectResult {
    return value instanceof RedirectResult;
  }

  /**
   * Prepares one multipart file field. The base64 wrapper becomes a File or Blob;
   * a Blob, a File or plain text is sent as given. Arrays are prepared item by item.
   */
  protected toBinaryPart(value: unknown): unknown {
    if (Array.isArray(value)) return value.map((item) => this.toBinaryPart(item));
    if (typeof value !== 'object' || value === null || value instanceof Blob) return value;
    const file = value as { base64?: unknown; contentType?: string; filename?: string };
    return typeof file.base64 === 'string'
      ? this.decodeBinaryFile({ ...file, base64: file.base64 })
      : value;
  }
`

/** Bullets added to the README's "Headers And Cookies" section. */
export const headerReadmeLines = [
  '- Generated methods send an `Accept` header built from the media types the operation declares for its success responses, JSON first, or `*/*` when it declares none. Raw `sdk.client` calls send `application/json, */*;q=0.8`.',
  "- For `Accept`, a header passed for one call wins, then one set on the client or a resource, then the operation's.",
  '- `Content-Type` is set from the request body the operation declares, and only a `Content-Type` passed for that call replaces it. A `Content-Type` in the client headers applies only to a request without a body.',
]

/** README text that follows the `ApiError` example in "Response And Error Format". */
export const responseBodyReadmeLines = [
  'Response bodies are decoded by their `Content-Type`: JSON is parsed, text-like bodies (`text/*`, XML, NDJSON, form-encoded) are returned as strings, multipart bodies as `FormData` and other types as a `Blob`. A body without a `Content-Type` is parsed as JSON when possible and returned as text otherwise. An empty body, including every `HEAD` response, resolves to `undefined`.',
  '',
  'A success response that declares JSON but cannot be parsed throws `ResponseParseError`, a subclass of `ApiError`. It carries the status and URL, the raw text in `body` and the parser error in `cause`.',
  '',
]

/**
 * Build the README sections for file uploads and redirects.
 * @param sdkClassName - Generated entry class name, such as `SdkClient`.
 * @param clientName - HTTP client variant the SDK was generated for.
 * @returns Markdown lines, ending with a blank line.
 */
export const transportReadmeLines = (
  sdkClassName: string,
  clientName: string,
): string[] => {
  const uploads = [
    '## File Uploads',
    '',
    'A `format: binary` field of a `multipart/form-data` body accepts a `Blob` or `File`, which is sent as a file part with its name and type. It also accepts the base64 wrapper used for whole-body binary uploads, and a plain string, which is sent as a text part. An array of files takes the same values.',
    '',
    '```ts',
    "const file = new File([bytes], 'receipt.pdf', { type: 'application/pdf' });",
    "const inline = { base64: 'JVBERi0xLjQK', filename: 'receipt.pdf', contentType: 'application/pdf' };",
    '```',
    '',
    'Form-urlencoded bodies and query parameters follow the `style` and `explode` the OpenAPI document declares, for example `address[city]=Riyadh` for `deepObject`. A nested object without a declared encoding is sent in the same bracket notation.',
    '',
    '## Redirects',
    '',
  ]
  // XMLHttpRequest and Angular's HttpClient never expose a redirect response.
  if (clientName === 'xhr' || clientName === 'angular')
    return [
      ...uploads,
      `The ${clientName} client runs on the browser's HTTP stack, which always follows redirects and resolves with the final response. The \`redirect\` option is accepted and has no effect; \`redirect: 'manual'\` cannot hand a redirect back.`,
      '',
    ]
  return [
    ...uploads,
    "`redirect` is `'follow'` by default: the HTTP client follows a 3xx response and the call resolves with the final response. `fetch` does not send `Authorization`, `Cookie` or `Proxy-Authorization` to another origin when it follows a redirect. Other headers, such as a custom API key header, are sent to the new location; use `redirect: 'manual'` when that matters.",
    '',
    "With `redirect: 'manual'` a 3xx status that the operation declares resolves with a `RedirectResult` (`status`, `location`, `url`) and no request is made to the new location. A 3xx status the operation does not declare throws `ApiError`. Set the mode on the client or for one call; the return type includes `RedirectResult` only when it is passed for the call.",
    '',
    '```ts',
    "import { RedirectResult } from './index';",
    '',
    `const manual = new ${sdkClassName}({ redirect: 'manual' });`,
    "const result = await sdk.client.get('/resource', { redirect: 'manual', _redirectStatuses: [302] });",
    'if (result instanceof RedirectResult) {',
    '  console.log(result.status, result.location);',
    '}',
    '```',
    '',
    "`redirect: 'manual'` needs a runtime that exposes redirect responses (Node, Bun, Deno, workers). A browser hides them, so the call fails there.",
    '',
  ]
}
