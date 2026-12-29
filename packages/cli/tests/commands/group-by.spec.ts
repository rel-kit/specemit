/**
 * Spec for `--group-by` and `sdk.groupBy` (issue 62). The contract is shaped
 * like Slack: every path is one dotted segment and the tag names the family,
 * so the default layout gives each operation a namespace of its own
 * (`sdk.chatPostMessage.chat.chatPostMessage`) and `tag` puts it under its
 * tag (`sdk.chat.chatPostMessage`).
 *
 * The specs run the real commands into a temporary folder and read the
 * written files: the SDK's resource files, the call path the docs print, the
 * resource files of the SDK embedded in the MCP project, the option recorded
 * in the manifest and the `SDK_GROUPED_BY_TAG` note in the JSON result. The
 * setting resolves flag → `sdk.groupBy` in the config → `path`, for `sdk`,
 * `docs` and `mcp` alike, and `generate` reads the config.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import type { JsonRecord } from '../../src/json.types'
import { runCommand, snapshot, tempDir, writeFiles } from '../support/harness'

/** These specs run real generators, so the limit is explicit and generous. */
vi.setConfig({ testTimeout: 180_000 })

/**
 * Build one POST operation with a JSON object response.
 * @param operationId - Operation id.
 * @param tag - The operation's only tag.
 * @returns The path item.
 */
const post = (operationId: string, tag: string) => ({
  post: {
    operationId,
    tags: [tag],
    responses: {
      '200': {
        description: 'OK',
        content: {
          'application/json': {
            schema: { type: 'object', properties: { ok: { type: 'boolean' } } },
          },
        },
      },
    },
  },
})

/** Slack-like contract: two `chat` operations and one `users` operation. */
const contract = JSON.stringify({
  openapi: '3.0.3',
  info: { title: 'Dotted', version: '1.0.0' },
  servers: [{ url: 'https://api.example.test' }],
  paths: {
    '/chat.postMessage': post('chat_postMessage', 'chat'),
    '/chat.delete': post('chat_delete', 'chat'),
    '/users.list': post('users_list', 'users'),
  },
})

/**
 * Create a working folder that holds the contract and, optionally, a config.
 * @param config - Contents of `specemit.config.json`; none when omitted.
 * @returns A lazy Effect yielding the folder.
 */
const workspace = (config?: JsonRecord) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'openapi.json': contract,
      ...(config === undefined
        ? {}
        : { 'specemit.config.json': JSON.stringify(config) }),
    })
    return cwd
  })

it.effect('sdk --group-by tag writes one resource per tag and says so', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace()
    const run = yield* runCommand(
      ['sdk', 'openapi.json', '-o', 'out', '--group-by', 'tag', '--json'],
      { cwd, json: true },
    )
    expect(run.code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    expect(files['sdk/resources/chat/chat.ts']).toContain(
      'sdk.chat.chatPostMessage(',
    )
    expect(files['sdk/resources/chat-post-message/chat.ts']).toBeUndefined()
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    expect(manifest.targets.sdk.options.groupBy).toBe('tag')
    expect(JSON.parse(run.stdout).result.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'SDK_GROUPED_BY_TAG',
        severity: 'info',
        target: 'sdk',
        message: 'Grouped 3 of 3 operations by tag into 2 resources.',
      }),
    )
  }),
)

it.effect('groups by path unless asked', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace()
    const run = yield* runCommand(
      ['sdk', 'openapi.json', '-o', 'out', '--json'],
      { cwd, json: true },
    )
    expect(run.code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    expect(files['sdk/resources/chat-post-message/chat.ts']).toContain(
      'sdk.chatPostMessage.chat.chatPostMessage(',
    )
    expect(files['sdk/resources/chat/chat.ts']).toBeUndefined()
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    // The default is not recorded, so a manifest of the default mode is unchanged.
    expect(manifest.targets.sdk.options).not.toHaveProperty('groupBy')
    expect(run.stdout).not.toContain('SDK_GROUPED_BY_TAG')
  }),
)

it.effect(
  'generate reads sdk.groupBy for the SDK, the docs and the MCP SDK',
  () =>
    Effect.gen(function* () {
      const cwd = yield* workspace({
        input: 'openapi.json',
        out: 'out',
        targets: ['sdk', 'docs', 'mcp'],
        sdk: { groupBy: 'tag' },
      })
      const run = yield* runCommand(['generate', '--yes'], { cwd })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      expect(files['sdk/resources/chat/chat.ts']).toBeDefined()
      expect(
        files['docs/reference/(api)/chat/chat-post-message.mdx'],
      ).toContain('sdk.chat.chatPostMessage(')
      expect(files['mcp/src/sdk/resources/chat/chat.tools.ts']).toBeDefined()
      const { targets } = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(targets.docs.options.groupBy).toBe('tag')
      expect(targets.mcp.options.groupBy).toBe('tag')
    }),
)

it.effect('the flag overrides the config on docs and mcp', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace({ input: 'openapi.json', out: 'out' })
    const docs = yield* runCommand(['docs', '--group-by', 'tag'], { cwd })
    const mcp = yield* runCommand(['mcp', '--group-by', 'tag'], { cwd })
    expect([docs.code, mcp.code]).toEqual([0, 0])
    const byTag = yield* snapshot(`${cwd}/out`)
    expect(byTag['docs/reference/(api)/chat/chat-delete.mdx']).toContain(
      'sdk.chat.chatDelete(',
    )
    expect(byTag['mcp/src/sdk/resources/chat/chat.tools.ts']).toBeDefined()
    const cwdTag = yield* workspace({
      input: 'openapi.json',
      out: 'out',
      sdk: { groupBy: 'tag' },
    })
    yield* runCommand(['docs', '--group-by', 'path'], { cwd: cwdTag })
    const byPath = yield* snapshot(`${cwdTag}/out`)
    expect(byPath['docs/reference/(api)/chat/chat-delete.mdx']).toContain(
      'sdk.chatDelete.chat.chatDelete(',
    )
  }),
)

it.effect('rejects a grouping outside path and tag with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* workspace()
    const flag = yield* runCommand(
      ['sdk', 'openapi.json', '--group-by', 'operation'],
      { cwd },
    )
    expect(flag.code).toBe(2)
    expect(flag.stderr).toMatch(/tag/)
    const configured = yield* workspace({ sdk: { groupBy: 'operation' } })
    const config = yield* runCommand(['sdk', 'openapi.json'], {
      cwd: configured,
    })
    expect(config.code).toBe(2)
    // Neither run wrote anything: each is checked in the folder it ran in.
    expect(yield* snapshot(`${cwd}/specemit`)).toEqual({})
    expect(yield* snapshot(`${configured}/specemit`)).toEqual({})
  }),
)
