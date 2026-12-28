/**
 * Flags the `mcp` and `mcp serve` commands share: how operations become tools
 * (tags, operation ids, methods, read-only, deprecated, strictness) and the API
 * base URL.
 * `selectionOverrides` turns parsed flags into the overrides `resolveMcpOptions`
 * merges with the config's `mcp` block.
 */
import * as Option from 'effect/Option'
import { Flag } from 'effect/cli'
import { McpMethod } from '../targets/mcp.schemas'
import type { McpOverrides } from './target-options.types'

/** Selection and base-URL flags. */
export const selectionFlags = {
  tag: Flag.String('tag').pipe(
    Flag.withDescription('Only operations with this tag; repeatable'),
    Flag.atLeast(0),
  ),
  excludeTag: Flag.String('exclude-tag').pipe(
    Flag.withDescription('Never operations with this tag; repeatable'),
    Flag.atLeast(0),
  ),
  operation: Flag.String('operation').pipe(
    Flag.withDescription('Only this operation id; repeatable'),
    Flag.atLeast(0),
  ),
  excludeOperation: Flag.String('exclude-operation').pipe(
    Flag.withDescription('Never this operation id; repeatable'),
    Flag.atLeast(0),
  ),
  method: Flag.Literals('method', McpMethod.literals).pipe(
    Flag.withDescription('Only operations with this HTTP method; repeatable'),
    Flag.atLeast(0),
  ),
  readOnly: Flag.Boolean('read-only').pipe(
    Flag.withDescription(
      'Only read operations: GET, HEAD and OPTIONS (default: off)',
    ),
    Flag.optional,
  ),
  includeDeprecated: Flag.Boolean('include-deprecated').pipe(
    Flag.withDescription('Include deprecated operations (default: off)'),
    Flag.optional,
  ),
  strict: Flag.Boolean('strict').pipe(
    Flag.withDescription(
      'Fail when an operation cannot become a tool instead of skipping it (default: off)',
    ),
    Flag.optional,
  ),
  baseUrl: Flag.String('base-url').pipe(
    Flag.withDescription(
      'Base URL of the API the tools call (default: the specification server)',
    ),
    Flag.optional,
  ),
}

/** Parsed values of `selectionFlags`. */
type SelectionValues = {
  readonly tag: ReadonlyArray<string>
  readonly excludeTag: ReadonlyArray<string>
  readonly operation: ReadonlyArray<string>
  readonly excludeOperation: ReadonlyArray<string>
  readonly method: ReadonlyArray<typeof McpMethod.Type>
  readonly readOnly: Option.Option<boolean>
  readonly includeDeprecated: Option.Option<boolean>
  readonly strict: Option.Option<boolean>
  readonly baseUrl: Option.Option<string>
}

/**
 * Convert parsed selection flags to option overrides.
 * @param flags - Values parsed from `selectionFlags`.
 * @returns Overrides; unset flags stay `undefined`.
 */
export const selectionOverrides = (flags: SelectionValues): McpOverrides => ({
  tags: flags.tag,
  excludeTags: flags.excludeTag,
  operations: flags.operation,
  excludeOperations: flags.excludeOperation,
  methods: flags.method,
  readOnly: Option.getOrUndefined(flags.readOnly),
  includeDeprecated: Option.getOrUndefined(flags.includeDeprecated),
  strict: Option.getOrUndefined(flags.strict),
  baseUrl: Option.getOrUndefined(flags.baseUrl),
})
