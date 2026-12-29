/**
 * Handles operations whose success response is `text/event-stream`. The
 * generated SDK has no streaming API: the runtime reads such a response to
 * its end and hands the method the whole text. Before this module the method
 * then validated that text against the JSON schema of the operation and
 * rejected with `ResponseValidationError` (OpenAI `createChatCompletion` with
 * `stream: true`). `oop.ts` now asks this module for a guard that returns the
 * text unchecked, for the TSDoc and README lines that say so, and for one
 * warning naming every such operation, which the `sdk` step prints.
 * Everything here is pure string work over facts read by `operationContract.ts`.
 */
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { operationPointer } from '../../openapi/common/parser/parseLocation'
import type { Operation } from '../../openapi/index'
import { cleanMediaType, successMediaTypes } from './operationContract'
import type { ContractNode } from './operationContract.types'
import type { EventStreamKind, EventStreamOperation } from './eventStream.types'
export type * from './eventStream.types'

/** Code of the warning that names the operations answering with an event stream. */
export const eventStreamCode = 'SDK_EVENT_STREAM_NOT_STREAMED'

/** Operations named in the warning before the rest is counted. */
const listedOperations = 5

/**
 * Classify an operation by its use of `text/event-stream`.
 * @param document - The whole source contract.
 * @param operation - Parsed operation.
 * @returns `only`, `mixed` or `none`; media type parameters are ignored.
 */
export const eventStreamKind = (
  document: ContractNode,
  operation: Operation,
): EventStreamKind => {
  const types = successMediaTypes(document, operation).map(cleanMediaType)
  if (!types.includes('text/event-stream')) return 'none'
  return types.every((type) => type === 'text/event-stream') ? 'only' : 'mixed'
}

/**
 * Build the statement that returns an event stream without validating it.
 * @param kind - Result of `eventStreamKind` for the operation.
 * @param returnType - Return type of the generated method.
 * @returns One indented statement ending in a line break, or `undefined` for an operation without an event stream. The cast is emitted because the method keeps the type of its JSON response.
 */
export const eventStreamGuard = (
  kind: EventStreamKind,
  returnType: string,
): string | undefined =>
  kind === 'none'
    ? undefined
    : `  // A text/event-stream response arrives as text; it is returned as received.\n  if (typeof response === 'string') return response as unknown as ${returnType};\n`

/**
 * Build the TSDoc lines that describe the event-stream behavior of a method.
 * @param kind - Result of `eventStreamKind` for the operation.
 * @returns Comment text lines without the leading ` * `; empty for an operation without an event stream.
 */
export const eventStreamComment = (kind: EventStreamKind): string[] => {
  if (kind === 'none') return []
  const when =
    kind === 'only'
      ? 'This operation answers with `text/event-stream`.'
      : 'This operation can answer with `text/event-stream`.'
  return [
    `${when} The SDK does not stream: the call resolves when the stream ends, with the whole event text as a string that is not validated and does not match the declared return type.`,
  ]
}

/**
 * List the generated methods whose operation declares an event stream.
 * @param document - The whole source contract.
 * @param client - Parsed client; its services hold the operations.
 * @returns One entry per such operation, in service and operation order.
 */
export const eventStreamOperations = (
  document: ContractNode,
  client: Client,
): EventStreamOperation[] =>
  client.services
    .flatMap((service) => service.operations)
    .flatMap((operation) => {
      const kind = eventStreamKind(document, operation)
      return kind === 'none'
        ? []
        : [
            {
              name: operation.name,
              method: operation.method,
              path: operation.path,
              kind,
            },
          ]
    })

/**
 * Record one warning that names the operations answering with an event stream.
 * @param client - SDK client being generated; its `issues` array is replaced by one that also holds the warning.
 * @param operations - Result of `eventStreamOperations`.
 * @returns Nothing; no warning is added when the list is empty or the client already has one. The warning points at the first operation.
 */
export const recordEventStreamIssue = (
  client: Client,
  operations: ReadonlyArray<EventStreamOperation>,
): void => {
  const issues = client.issues ?? []
  if (
    !operations.length ||
    issues.some((item) => item.code === eventStreamCode)
  )
    return
  const listed = operations
    .slice(0, listedOperations)
    .map(({ name, method, path }) => `${name} (${method} ${path})`)
  const hidden = operations.length - listed.length
  const [first] = operations
  const issue: GenerationIssue = {
    blocking: false,
    code: eventStreamCode,
    message: `${operations.length} ${operations.length === 1 ? 'operation answers' : 'operations answer'} with text/event-stream: ${listed.join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}. The generated SDK does not stream; such a call resolves with the whole event text as an unvalidated string when the stream ends.`,
    severity: 'warning',
    details: { operations: operations.map(({ name }) => name) },
    ...(first === undefined
      ? {}
      : {
          sourceLocation: {
            kind: 'operation' as const,
            operationName: first.name,
            pointer: operationPointer(first.path, first.method),
          },
        }),
  }
  client.issues = [...issues, issue]
}

/**
 * Build the README section about event-stream responses.
 * @param heading - Markdown heading line for the section, including its `#` marks.
 * @param operations - Result of `eventStreamOperations`.
 * @returns Markdown lines ending with a blank line; empty when no operation declares an event stream.
 */
export const eventStreamReadmeLines = (
  heading: string,
  operations: ReadonlyArray<EventStreamOperation>,
): string[] => {
  if (!operations.length) return []
  const listed = operations
    .slice(0, listedOperations)
    .map(({ name }) => `\`${name}\``)
  const hidden = operations.length - listed.length
  return [
    heading,
    '',
    `These operations can answer with \`text/event-stream\`: ${listed.join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}. This SDK has no streaming API. Such a call waits for the stream to end and resolves with the whole event text as a string. The text is not validated and does not match the method's declared return type, so check \`typeof result === 'string'\` before using it. To read events as they arrive, call the endpoint with \`fetch\` and read \`response.body\`.`,
    '',
  ]
}
