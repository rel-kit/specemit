/**
 * Resolves the layout of one run from the configuration and checks the keys
 * that belong to it. Every generating command calls `resolveRunLayout` before it
 * loads the specification, so a wrong setting fails fast with exit 2 and the
 * key's name. `layout-options.ts` then turns the result into target options.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { normalizePackageName } from '@specemit/sdk-generator-core/generator/generate/packageName'
import type { CommandContext } from '../commands/context.types'
import { UsageError } from '../errors'
import type { TargetNameValue } from '../services/config-file.types'
import { WorkingDirectory } from '../services/working-directory'
import { Workspace } from '../services/workspace.service'
import type { MonorepoRun, RunLayout } from './run-layout.types'

/**
 * Whether one folder is the other or lies below it.
 * @param path - Platform path service.
 * @param folder - Absolute folder.
 * @param parent - Absolute folder it may be in.
 * @returns `true` when `parent` holds `folder`.
 */
const isWithin = (path: Path.Path, folder: string, parent: string): boolean => {
  const relative = path.relative(parent, folder)
  return relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative)
}

/**
 * Refuse MCP package settings without the layout.
 * @param mcp - The `mcp` block of the configuration.
 * @returns Success, or `UsageError` naming the key.
 */
const requireNoPackageKeys = (
  mcp: CommandContext['config']['mcp'],
): Effect.Effect<void, UsageError> => {
  const key = (['out', 'packageName'] as const).find(
    (name) => mcp?.[name] !== undefined,
  )
  return key === undefined
    ? Effect.void
    : Effect.fail(
        new UsageError({
          detail: `"mcp.${key}" only applies with layout: "monorepo" in the configuration. Set the layout or remove the key.`,
        }),
      )
}

/**
 * Check the MCP package's folder and name.
 * @param context - Command context with the configuration.
 * @param outDir - SDK package folder as the user gave it.
 * @param needed - Whether the run writes the MCP package.
 * @returns Success; `UsageError` when a needed key is missing or the two folders overlap.
 */
const checkMcpPackage = Effect.fn('layout.checkMcpPackage')(function* (
  context: CommandContext,
  outDir: string,
  needed: boolean,
) {
  const mcp = context.config.mcp
  const usable = {
    out: mcp?.out,
    packageName: normalizePackageName(mcp?.packageName ?? ''),
  }
  const missing = (['out', 'packageName'] as const).find(
    (name) => !usable[name],
  )
  if (needed && missing)
    return yield* new UsageError({
      detail: `"mcp.${missing}" is missing or not usable in the configuration. The mcp target needs it with layout: "monorepo".`,
    })
  if (mcp?.out === undefined) return
  const path = yield* Path.Path
  const cwd = yield* WorkingDirectory
  const sdkFolder = path.resolve(cwd, outDir)
  const mcpFolder = path.resolve(cwd, mcp.out)
  if (
    isWithin(path, mcpFolder, sdkFolder) ||
    isWithin(path, sdkFolder, mcpFolder)
  )
    return yield* new UsageError({
      detail: `"mcp.out" (${mcp.out}) and the SDK package folder (${outDir}) overlap. Each package needs a folder of its own.`,
    })
})

/**
 * Resolve the layout of a run.
 * @param context - Command context with the configuration.
 * @param outDir - Output folder as the user gave it.
 * @param targets - Targets the run writes.
 * @returns The layout; `UsageError` (exit 2) naming a key that is missing or does not apply, or when there is no workspace to add a package to.
 */
export const resolveRunLayout = Effect.fn('layout.resolve')(function* (
  context: CommandContext,
  outDir: string,
  targets: ReadonlyArray<TargetNameValue>,
) {
  const { layout, mcp } = context.config
  if (layout === undefined) {
    yield* requireNoPackageKeys(mcp)
    return { kind: 'separate' } satisfies RunLayout
  }
  yield* checkMcpPackage(context, outDir, targets.includes('mcp'))
  const workspace = yield* (yield* Workspace).inspect
  const writesPackage = targets.includes('sdk') || targets.includes('mcp')
  if (writesPackage && Option.isNone(workspace))
    return yield* new UsageError({
      detail:
        'layout: "monorepo" needs a pnpm, npm, Yarn or Bun workspace with at least one package. Run specemit from the root of the repository.',
    })
  const run: MonorepoRun = {
    kind: 'monorepo',
    mcpOut: mcp?.out,
    mcpPackageName:
      mcp?.packageName === undefined
        ? undefined
        : normalizePackageName(mcp.packageName),
    workspace,
  }
  return run
})
