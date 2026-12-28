/**
 * The `PreviewSite` service for specs that need a failure the command line
 * cannot produce. The file system, paths and HTTP listener are Node's, over
 * temporary folders; what a spec does not reach (`SpecSource`, `McpTarget`,
 * most of `Reporter`) dies when it is called.
 */
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as NodePath from '@effect/platform-node/NodePath'
import * as Deferred from 'effect/Deferred'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { PreviewSite } from '../../src/preview/preview-site.service'
import type {
  ComposedSite,
  ServeOptions,
} from '../../src/preview/preview.types'
import { nodeHttpListener } from '../../src/services/http-listener.node'
import { Reporter } from '../../src/services/reporter.service'
import { SpecSource } from '../../src/services/spec-source.service'
import { McpTarget } from '../../src/targets/mcp.target'
import { missingCommandSpawner } from './spawner'
import type { PreviewServiceOptions } from './preview-service.types'

/**
 * Build the service.
 * @param options - Spawner, replaced file system operations and where warnings go.
 * @returns A Layer that needs nothing else.
 */
export const previewService = (options: PreviewServiceOptions = {}) => {
  const files = Layer.effect(
    FileSystem.FileSystem,
    Effect.map(FileSystem.FileSystem, (fs) => ({
      ...fs,
      ...options.replaceFs?.(fs),
    })),
  ).pipe(Layer.provide(NodeFileSystem.layer))
  return PreviewSite.layer.pipe(
    Layer.provide([
      files,
      NodePath.layer,
      nodeHttpListener,
      options.spawner ?? missingCommandSpawner,
      Layer.mock(SpecSource, {}),
      Layer.mock(McpTarget, {}),
      Layer.mock(Reporter, {
        mode: 'plain',
        warn: (message) => Effect.sync(() => options.warnings?.push(message)),
      }),
    ]),
  )
}

/**
 * Serve a site on a free port in the background of the test.
 * @param site - Site to serve.
 * @param options - What a page load runs, and whether to open a browser.
 * @returns The address, once the server answers there; it stops with the test's scope.
 */
export const serveInBackground = Effect.fnUntraced(function* (
  site: ComposedSite,
  options: Partial<Pick<ServeOptions, 'open' | 'recompose'>>,
) {
  const preview = yield* PreviewSite
  const ready = yield* Deferred.make<string>()
  yield* Effect.forkScoped(
    preview.serve(site, {
      port: 0,
      open: false,
      recompose: Effect.succeed(site),
      ...options,
      onReady: (url) => Effect.asVoid(Deferred.succeed(ready, url)),
    }),
  )
  return yield* Deferred.await(ready)
})
