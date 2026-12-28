/**
 * The `PreviewSite` service behind `specemit preview`: composes one view-only
 * site from the manifest (`preview.compose.ts`), serves it on the loopback
 * interface (`preview.serve.ts`), or writes it as static files
 * (`preview.write.ts`). The page is the viewer shipped with the CLI, so a
 * preview installs nothing and starts no other process. The output folder is
 * only read. The Layer captures the platform services, `HttpListener`, the
 * `Reporter`, `SpecSource` and `McpTarget` when built.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { HttpListener } from '../services/http-listener.service'
import { Reporter } from '../services/reporter.service'
import { SpecSource } from '../services/spec-source.service'
import { McpTarget } from '../targets/mcp.target'
import { composeSite } from './preview.compose'
import { serve } from './preview.serve'
import type { PreviewDeps, PreviewSiteShape } from './preview.types'
import { writeSite } from './preview.write'
export type * from './preview.types'

/** Composes and runs the preview site; see `PreviewSiteShape`. */
export class PreviewSite extends Context.Service<
  PreviewSite,
  PreviewSiteShape
>()('specemit/cli/PreviewSite', {
  make: Effect.gen(function* () {
    const deps: PreviewDeps = {
      fs: yield* FileSystem.FileSystem,
      path: yield* Path.Path,
      spawner: yield* ChildProcessSpawner,
      listener: yield* HttpListener,
      reporter: yield* Reporter,
      specSource: yield* SpecSource,
      mcp: yield* McpTarget,
    }
    return {
      compose: (input) =>
        observeOperation(
          'PreviewSite.compose',
          composeSite(deps, input),
          'Debug',
        ),
      serve: (site, options) =>
        observeOperation(
          'PreviewSite.serve',
          serve(deps, site, options),
          'Debug',
        ),
      build: (site, options) =>
        observeOperation(
          'PreviewSite.build',
          writeSite(deps, site, options),
          'Debug',
        ),
    } satisfies PreviewSiteShape
  }),
}) {
  /** Live Layer; needs the platform, `HttpListener`, the `Reporter`, `SpecSource` and `McpTarget`. */
  static readonly layer = Layer.effect(this, this.make)
}
