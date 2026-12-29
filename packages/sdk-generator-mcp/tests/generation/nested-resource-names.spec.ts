/**
 * Spec for an MCP project over a contract whose nested resources and
 * operations are named like members of the SDK's `Resource` base class (issue
 * 58). The embedded SDK renames the nested `headers` and `query` properties
 * and calls the operation `getQuery` `getQuery1`; the tools are keyed by SDK
 * method name and import the resource classes, so the project compiles only
 * when both targets agree on those names.
 * `nested-resource-named-like-base-member.json` is the same contract the SDK
 * spec of the core package type-checks.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { toolNames, verifyFixture } from './harness'

/** Contract with `/items/headers`, `/items/query` and an operation called `getQuery`. */
const fixture = 'nested-resource-named-like-base-member.json'

it.live(
  'compiles and names its tools after the renamed SDK methods',
  () =>
    Effect.gen(function* () {
      const names = toolNames(yield* verifyFixture(fixture))
      expect([...names].sort()).toEqual([
        'getQuery1',
        'listHeaders',
        'listItemHeaders',
        'listItemParts',
        'listItems',
      ])
    }),
  120_000,
)
