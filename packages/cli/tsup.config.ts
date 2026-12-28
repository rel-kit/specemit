/**
 * Build for the published `specemit` package (design decision 4). One ESM
 * build runs on Node ≥ 22.19 and Bun ≥ 1.3.10: `src/bin.ts` is the executable,
 * `src/index.ts` the `defineConfig` entry with types. `@specemit/*` workspace
 * source is inlined; every other package stays external and must be declared
 * in `package.json` (the build fails otherwise). Generator templates and the
 * Scalar browser bundle are copied to `dist/assets/{sdk,mcp,scalar}` in the
 * layout `AssetLocator.fromRoot` reads, the preview viewer (built first by the
 * package's `build` script) to `dist/assets/preview`, and the generator fingerprint is fixed
 * at build time. Run it with `bun --bun tsup` so the fingerprint module is
 * imported from workspace source. This file is build configuration, exempt
 * from the Effect conventions (design decision 13).
 */
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Options } from 'tsup'

type Plugin = NonNullable<Options['esbuildPlugins']>[number]

const packageRoot = dirname(fileURLToPath(import.meta.url))
const packagesRoot = resolve(packageRoot, '..')
const assetsRoot = join(packageRoot, 'dist/assets')

/** Kept as a variable so the config bundler leaves the import to the runtime. */
const fingerprintModule =
  '@specemit/sdk-generator-shared/generator/artifact-workflows/manifest'
const { artifactGeneratorFingerprint } = (await import(fingerprintModule)) as {
  artifactGeneratorFingerprint: string
}

/** Marks every bare import except `@specemit/*` external. */
const externalizeThirdParty: Plugin = {
  name: 'specemit-externalize-third-party',
  setup(build) {
    build.onResolve({ filter: /^[^./]/ }, (args) =>
      args.path.startsWith('@specemit/')
        ? undefined
        : { path: args.path, external: true },
    )
  },
}

/** Package name of a bare specifier (`@scope/name/x` → `@scope/name`). */
const packageName = (specifier: string): string => {
  const parts = specifier.split('/')
  return specifier.startsWith('@')
    ? `${parts[0]}/${parts[1]}`
    : parts[0] ?? specifier
}

/** Fail when the bundle imports a package `package.json` does not declare. */
const assertDeclaredExternals = (): void => {
  const manifest = JSON.parse(
    readFileSync(join(packageRoot, 'package.json'), 'utf8'),
  ) as {
    dependencies?: Record<string, string>
  }
  const declared = new Set(Object.keys(manifest.dependencies ?? {}))
  const metafile = JSON.parse(
    readFileSync(join(packageRoot, 'dist/metafile-esm.json'), 'utf8'),
  ) as {
    outputs: Record<
      string,
      { imports: Array<{ path: string; external?: boolean }> }
    >
  }
  const imported = new Set(
    Object.values(metafile.outputs)
      .flatMap((output) => output.imports)
      .filter((entry) => entry.external && !entry.path.startsWith('node:'))
      .map((entry) => packageName(entry.path)),
  )
  const builtins = new Set(
    createRequire(import.meta.url)('node:module').builtinModules as string[],
  )
  const missing = [...imported]
    .filter((name) => !declared.has(name) && !builtins.has(name))
    .sort()
  if (missing.length > 0)
    throw new Error(
      `Undeclared runtime dependencies in packages/cli/package.json: ${missing.join(', ')}`,
    )
  // The metafile is only for this check; it must not ship in the package.
  rmSync(join(packageRoot, 'dist/metafile-esm.json'))
}

/** Copy generator assets into the `AssetLocator.fromRoot` layout, and the built preview viewer beside them. */
const copyAssets = (): void => {
  cpSync(
    join(packagesRoot, 'preview-viewer/dist'),
    join(assetsRoot, 'preview'),
    {
      recursive: true,
    },
  )
  cpSync(
    join(packagesRoot, 'sdk-generator-templates/src/typescript/templates'),
    join(assetsRoot, 'sdk'),
    { recursive: true },
  )
  cpSync(
    join(packagesRoot, 'sdk-generator-mcp/templates/mcp'),
    join(assetsRoot, 'mcp'),
    { recursive: true },
  )
  cpSync(
    join(packagesRoot, 'sdk-generator-scalar/templates/scalar'),
    join(assetsRoot, 'scalar'),
    { recursive: true },
  )
  const scalarEntry = createRequire(
    join(packagesRoot, 'sdk-generator-scalar/package.json'),
  ).resolve('@scalar/api-reference')
  mkdirSync(join(assetsRoot, 'scalar/api-reference'), { recursive: true })
  cpSync(
    join(dirname(scalarEntry), 'browser/standalone.js'),
    join(assetsRoot, 'scalar/api-reference/standalone.js'),
  )
}

export default defineConfig({
  entry: { bin: 'src/bin.ts', index: 'src/index.ts' },
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  splitting: true,
  sourcemap: false,
  metafile: true,
  dts: { entry: { index: 'src/index.ts' } },
  noExternal: [/^@specemit\//],
  esbuildPlugins: [externalizeThirdParty],
  define: {
    __SPECEMIT_GENERATOR_FINGERPRINT__: JSON.stringify(
      artifactGeneratorFingerprint,
    ),
  },
  onSuccess: async () => {
    assertDeclaredExternals()
    copyAssets()
  },
})
