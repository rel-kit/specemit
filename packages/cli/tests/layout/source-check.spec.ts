/**
 * Spec for `// @ts-nocheck` in the SDK package: every TypeScript file starts
 * with it once, `--verify` still finds an error in the source and reports the
 * line of the written file, and the default layout has no such line.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { withTypeErrorIn } from '../support/broken-sdk'
import { snapshot } from '../support/harness'
import {
  configure,
  generated,
  generatedWith,
  layoutConfig,
  monorepo,
  sdkFolder,
  specemit,
} from '../support/monorepo'
import { realSpawner } from '../support/spawner'

vi.setConfig({ testTimeout: 180_000 })

it.effect('every TypeScript file of the SDK starts with the line once', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    const files = Object.entries(yield* snapshot(`${cwd}/${sdkFolder}`))
    const source = files.filter(([file]) => file.endsWith('.ts'))
    expect(source.length).toBeGreaterThan(5)
    for (const [, text] of source)
      expect(text.split('// @ts-nocheck\n')).toHaveLength(2)
    expect(
      source.every(([, text]) => text.startsWith('// @ts-nocheck\n')),
    ).toBe(true)
    const flags = yield* configure(cwd, {
      input: layoutConfig.input ?? '',
      out: 'flat',
    })
    yield* generatedWith(cwd, flags, 'sdk')
    const flat = Object.values(yield* snapshot(`${cwd}/flat`)).join('\n')
    expect(flat).not.toContain('@ts-nocheck')
  }),
)

it.live('--verify reports the line of the written file', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    const written = yield* snapshot(`${cwd}/${sdkFolder}`)
    const lines = (written['src/client.ts'] ?? '').split('\n').length
    const run = yield* specemit(cwd, ['sdk', '--verify'], {
      generators: withTypeErrorIn('src/client.ts'),
      spawner: realSpawner,
    })
    expect(run.code).toBe(1)
    expect(run.stderr).toContain(`src/client.ts(${lines},`)
  }),
)
