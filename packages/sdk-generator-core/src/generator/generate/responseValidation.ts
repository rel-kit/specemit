/**
 * Source fragments for response validation in the generated SDK. `oop.ts`
 * splices them into `client.ts` (the `validateResponses` option, its types and
 * `ResponseValidationError`), into the shared `Resource` base (the
 * `validateResponse` method) and into every operation method (its `return`
 * statement). The fragments are plain TypeScript text in the generated SDK's
 * own style and are the same for every HTTP client variant (fetch, node,
 * axios, xhr, angular), because validation happens after the transport has
 * returned. The emitted code depends only on a schema's `safeParse`, so
 * `client.ts` does not import the validator. The default mode is `warn`
 * (issue 62): a body that does not match is returned as received and reported
 * once through `logger.warn`, because real APIs stray from their documents
 * and a correct call should not fail for it. `throw` rejects instead, and in
 * every mode a valid response yields the parsed value as `schema.parse` did.
 * The transport reports an empty body as `undefined`; that is not validated,
 * and resolves to `null` for an operation without a response body (as it
 * always did) and to `undefined` for one that declares a body.
 */
import {
  fallbackSdkExampleCall,
  sdkExampleLines,
  sdkExampleWithOptions,
  type SdkExampleCall,
} from './sdkExampleCall'

/** Values accepted by the generated `validateResponses` option, in the order the emitted type lists them. */
export const responseValidationModes = ['throw', 'warn', 'off'] as const

/** Mode a generated client uses until `validateResponses` is set. */
export const defaultResponseValidationMode: (typeof responseValidationModes)[number] =
  'warn'

/** Most issues one `warn` report passes to the logger; the message itself states the total. */
export const warnedIssueLimit = 5

/** Exported value names `index.ts` re-exports from `client.ts`. */
export const responseValidationValueExports = ['ResponseValidationError']

/** Exported type names `index.ts` re-exports from `client.ts`. */
export const responseValidationTypeExports = [
  'ResponseValidationIssue',
  'ResponseValidationMode',
]

/** Types and the error class emitted into `client.ts`, after `Logger`. */
export const responseValidationClientSource = `/** How generated methods treat a response body that does not match its schema. */
export type ResponseValidationMode = ${responseValidationModes.map((mode) => `'${mode}'`).join(' | ')};

/** One schema mismatch; these are the validator's own issue objects. */
export type ResponseValidationIssue = {
  readonly code?: string;
  readonly message: string;
  readonly path?: ReadonlyArray<PropertyKey>;
};

/** Outcome of checking one response body. */
export type ResponseSchemaResult<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: ReadonlyArray<ResponseValidationIssue> } };

/** The part of an operation's response schema the SDK calls. */
export type ResponseSchema<T> = {
  safeParse: (value: unknown) => ResponseSchemaResult<T>;
};

/**
 * A response body did not match its operation's schema.
 * \`issues\` holds the validator's issues, \`response\` the body as received,
 * and \`cause\` the validator's original error.
 */
export class ResponseValidationError extends Error {
  constructor(
    public readonly operation: string,
    public readonly issues: ReadonlyArray<ResponseValidationIssue>,
    public readonly response: unknown,
    cause?: unknown,
  ) {
    const first = issues[0];
    const where = first?.path?.length ? ' at ' + first.path.map(String).join('.') : '';
    super(
      'Response validation failed for ' + operation + ': ' + issues.length +
        (issues.length === 1 ? ' issue' : ' issues') +
        (first ? '; first' + where + ': ' + first.message : ''),
    );
    this.name = 'ResponseValidationError';
    Object.defineProperty(this, 'cause', { configurable: true, value: cause, writable: true });
  }
}
`

/** The `validateResponse` method emitted into the `Resource` base class. */
export const responseValidationResourceMethod = `  /**
   * Checks one response body against its schema using the call's mode, or the client's.
   * \`warn\` (the default) logs the first issues once and returns the body as received,
   * \`throw\` raises ResponseValidationError, and \`off\` returns the body without checking it.
   * An empty body is never a mismatch: it resolves to null where the schema allows no body, else to undefined.
   */
  protected validateResponse<T>(
    operation: string,
    schema: ResponseSchema<T>,
    response: unknown,
    mode: ResponseValidationMode = this.client.validateResponses,
  ): T {
    if (response === undefined) {
      const empty = schema.safeParse(null);
      return empty.success ? empty.data : (undefined as T);
    }
    if (mode === 'off') return response as T;
    const result = schema.safeParse(response);
    if (result.success) return result.data;
    const error = new ResponseValidationError(operation, result.error.issues, response, result.error);
    if (mode !== 'warn') throw error;
    this.client.logger.warn(error.message, { operation, issues: error.issues.slice(0, ${warnedIssueLimit}) });
    return response as T;
  }
`

/**
 * Build the `return` statement of one generated operation method.
 * @param schemaRegistry - Name of the resource's schema registry constant, such as `petSchemas`.
 * @param operationName - Method name, also the registry key and the name reported in errors.
 * @returns One indented statement that validates `response` with the per-call mode `options.validateResponses`.
 */
export const responseValidationReturn = (
  schemaRegistry: string,
  operationName: string,
): string =>
  `  return this.validateResponse('${operationName}', ${schemaRegistry}.${operationName}.output, response, options.validateResponses);`

/**
 * Build the README section that documents the option.
 * @param heading - Markdown heading line for the section, including its `#` marks.
 * @param sdkClassName - Generated entry class name, such as `SdkClient`.
 * @param example - A real generated call; the per-call line is left out for the raw-client fallback, which takes no validation option.
 * @returns Markdown lines, ending with a blank line.
 */
export const responseValidationReadmeLines = (
  heading: string,
  sdkClassName: string,
  example: SdkExampleCall,
): string[] => {
  const usesResource = example !== fallbackSdkExampleCall
  return [
    heading,
    '',
    'Generated methods check every success response against the schema from the OpenAPI document. An empty body is not checked: it resolves to `undefined`, or to `null` when the operation declares no response body. `validateResponses` chooses what happens when a response does not match:',
    '',
    '- `warn` (default): the call resolves with the body as received and reports the mismatch once through `logger.warn`, which is `console.warn` unless you pass a `logger`.',
    '- `throw`: the call rejects with `ResponseValidationError`.',
    '- `off`: the call resolves with the body as received and does not check it.',
    '',
    'With `warn` and `off` the returned value may not match its TypeScript type. Real APIs stray from their documents, so the default does not fail a call the server answered. Set `throw` to make a mismatch an error. Set the mode on the client, change it later with `setConfig`, or pass it for one call.',
    '',
    '```ts',
    `const strict = new ${sdkClassName}({ validateResponses: 'throw' });`,
    "sdk.client.setConfig({ validateResponses: 'off' });",
    ...(usesResource
      ? [sdkExampleWithOptions(example, "{ validateResponses: 'off' }")]
      : []),
    '```',
    '',
    'With `throw`, `ResponseValidationError` carries the operation name, the validation issues and the raw response body. Its `cause` is the original Zod error.',
    '',
    '```ts',
    "import { ResponseValidationError } from './index';",
    '',
    'try {',
    ...sdkExampleLines(example, 'result', 2),
    '} catch (error) {',
    '  if (error instanceof ResponseValidationError) {',
    '    console.error(error.operation, error.issues, error.response);',
    '  }',
    '}',
    '```',
    '',
  ]
}
