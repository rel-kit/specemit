/**
 * Turns an uploaded specification into a bounded, JSON-compatible object.
 * Bytes are size-checked and decoded as strict UTF-8, the text is parsed as
 * JSON or YAML, and the result is walked once to enforce the node and nesting
 * limits and reject cyclic aliases and prototype-polluting keys before any
 * third-party library traverses it. Every rejection is thrown as an
 * `ArtifactWorkflowError`; `canonicalizeSpecification` and the Postman facade
 * call these functions inside `Effect.try` and translate the failure.
 */
import { parseDocument } from 'yaml'
import {
  artifactLimits,
  type SpecificationInput,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  pointerToken,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { ContractValue, ParsedSpecification } from './specification.types'

/** Object keys that could rewrite a prototype when a document is merged. */
const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Validate bounded JSON data before handing it to any third-party traversal.
 * @param input - Parsed document, or any value nested inside one.
 * @returns Nothing when the value is within limits and JSON-compatible.
 * @throws ArtifactWorkflowError for too many nodes or levels, a non-finite
 * number, a cyclic YAML alias, or an unsafe object key.
 */
export const assertSafeDocument = (input: ContractValue): void => {
  const ancestors = new Set<object>()
  let count = 0

  /**
   * Check one value and descend into its members.
   * @param value - Value to check.
   * @param pointer - JSON Pointer of `value` from the document root.
   * @param depth - Number of containers between the root and `value`.
   * @returns Nothing.
   */
  const visit = (
    value: ContractValue,
    pointer: string,
    depth: number,
  ): void => {
    if (++count > artifactLimits.nodes || depth > artifactLimits.nesting)
      throw workflowFailure(
        'SPEC_STRUCTURE_LIMIT',
        'parse',
        'Document structure exceeds the configured limit.',
        pointer,
        413,
      )
    if (typeof value === 'number' && !Number.isFinite(value))
      throw workflowFailure(
        'INVALID_JSON_VALUE',
        'parse',
        'Document must contain JSON-compatible values.',
        pointer,
      )
    if (typeof value !== 'object' || value === null) return
    if (ancestors.has(value))
      throw workflowFailure(
        'CYCLIC_YAML_ALIAS',
        'parse',
        'Cyclic YAML aliases are not supported; use schema references.',
        pointer,
      )
    ancestors.add(value)
    for (const [key, child] of Object.entries(value)) {
      const childPointer = `${pointer}/${pointerToken(key)}`
      if (unsafeKeys.has(key))
        throw workflowFailure(
          'UNSAFE_OBJECT_KEY',
          'parse',
          'Unsafe object key.',
          childPointer,
        )
      visit(child, childPointer, depth + 1)
    }
    ancestors.delete(value)
  }
  visit(input, '', 0)
}

/**
 * Reject missing or oversized content and decode it as strict UTF-8.
 * @param input - Uploaded specification text or bytes.
 * @returns The exact uploaded text.
 * @throws ArtifactWorkflowError when content is absent, larger than
 * `artifactLimits.uploadBytes`, or not valid UTF-8.
 */
const decodeSource = (input: SpecificationInput): string => {
  const { content } = input
  if (typeof content === 'string') {
    if (Buffer.byteLength(content) > artifactLimits.uploadBytes)
      throw uploadTooLarge()
    return content
  }
  if (!(content instanceof Uint8Array))
    throw workflowFailure(
      'INVALID_SPECIFICATION_INPUT',
      'parse',
      'Provide specification text or bytes.',
      undefined,
      400,
    )
  if (content.byteLength > artifactLimits.uploadBytes) throw uploadTooLarge()
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      content,
    )
  } catch {
    throw workflowFailure(
      'INVALID_UTF8',
      'parse',
      'Upload is not valid UTF-8.',
      undefined,
      400,
    )
  }
}

/**
 * Build the rejection for an upload over the byte limit.
 * @returns The failure to throw.
 */
const uploadTooLarge = () =>
  workflowFailure(
    'UPLOAD_TOO_LARGE',
    'parse',
    'Upload must be 50 MiB or smaller.',
    undefined,
    413,
  )

/**
 * Parse trimmed specification text in the syntax its first character implies.
 * @param text - Source without a byte-order mark or surrounding whitespace.
 * @param format - `json` when the text opens with `{` or `[`, otherwise `yaml`.
 * @returns The parsed value; YAML aliases are expanded up to 50 times.
 * @throws ArtifactWorkflowError when the text is not well-formed.
 */
const parseText = (text: string, format: 'json' | 'yaml'): ContractValue => {
  try {
    if (format === 'json') return JSON.parse(text)
    const yaml = parseDocument(text, { uniqueKeys: true, schema: 'core' })
    if (yaml.errors.length) throw new Error('Invalid YAML')
    return yaml.toJS({ maxAliasCount: 50 })
  } catch {
    throw workflowFailure(
      'MALFORMED_SPECIFICATION',
      'parse',
      `Invalid ${format.toUpperCase()} document.`,
      undefined,
      400,
    )
  }
}

/**
 * Decode bounded UTF-8 input as JSON or YAML and retain the exact uploaded source.
 * @param input - Uploaded specification text or bytes.
 * @returns The uploaded text, its parsed root object and its syntax.
 * @throws ArtifactWorkflowError when the upload is missing, oversized, not
 * UTF-8, empty, malformed, unsafe to traverse, or not an object.
 */
export const parseSpecificationInput = (
  input: SpecificationInput,
): ParsedSpecification => {
  const source = decodeSource(input)
  const text = source.replace(/^\uFEFF/, '').trim()
  if (!text)
    throw workflowFailure(
      'EMPTY_SPECIFICATION',
      'parse',
      'Specification is empty.',
      undefined,
      400,
    )
  const format = /^[\[{]/.test(text) ? 'json' : 'yaml'
  const parsed = parseText(text, format)
  assertSafeDocument(parsed)
  if (!isRecord(parsed))
    throw workflowFailure(
      'INVALID_SPECIFICATION',
      'parse',
      'Specification must be an object.',
    )
  return { source, document: parsed, format }
}
