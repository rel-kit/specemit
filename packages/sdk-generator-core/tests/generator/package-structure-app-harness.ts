/**
 * Harness that type-checks an app against the SDK package. It writes both to a
 * scoped folder under `tests/__generated__` (ignored by git), links the package
 * into the app's `node_modules` as a package manager does, and runs the real
 * TypeScript 7 compiler, because 5.5.3 does not know `erasableSyntaxOnly`. The
 * folder is inside this package, so the SDK's `zod` import resolves.
 */
import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import nodePath from 'node:path'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { NodeGeneratorPlatform } from '../../src/generator/effect-core/GeneratorPlatform.node'
import { rendering } from './generated-names-harness'
import type { GeneratedFile } from './generated-names-harness.types'
import { generatePetstore } from './package-structure-harness'

/** Resolves the compiler from this package. */
const require = createRequire(import.meta.url)

/** Folder that holds the packages while a test runs. */
const generatedRoot = fileURLToPath(
  new URL('../__generated__', import.meta.url),
)

/** Compiler options of the app, with the rules the SDK source does not follow. */
const appConfig = {
  compilerOptions: {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'bundler',
    lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    noUnusedLocals: true,
    erasableSyntaxOnly: true,
    exactOptionalPropertyTypes: true,
  },
  files: ['app.ts'],
}

/**
 * Run TypeScript 7 in a folder.
 * @param cwd - Folder with a `tsconfig.json`.
 * @returns A lazy Effect yielding the lines that report an error; a run that fails without any yields its output.
 */
const compile = (cwd: string) =>
  Effect.callback<string[]>((resume) => {
    const compiler = nodePath.join(
      nodePath.dirname(require.resolve('typescript-7/package.json')),
      'bin/tsc',
    )
    const child = execFile(
      process.execPath,
      [compiler, '--pretty', 'false', '-p', '.'],
      { cwd },
      (error, stdout, stderr) => {
        const errors = stdout
          .split('\n')
          .filter((line) => /error TS/.test(line))
        const silent = error && errors.length === 0
        resume(Effect.succeed(silent ? [`${stdout}${stderr}`] : errors))
      },
    )
    return Effect.sync(() => child.kill())
  })

/**
 * Type-check an app file against the Petstore SDK package.
 * @param app - Text of the app's only file.
 * @param finish - Last step for each SDK file, such as `skipTypeCheck`.
 * @returns A lazy Effect yielding one line per compiler error, with paths relative to the app; the files are removed afterwards.
 */
export const strictAppErrors = (
  app: string,
  finish: (file: GeneratedFile) => string,
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const files = yield* generatePetstore({
      package: { name: '@acme/petstore', structure: {} },
    })
    yield* fs.makeDirectory(generatedRoot, { recursive: true })
    const root = yield* fs.makeTempDirectoryScoped({
      directory: generatedRoot,
      prefix: 'strict-app-',
    })
    for (const [name, content] of files) {
      const target = path.join(root, 'petstore', name)
      yield* fs.makeDirectory(path.dirname(target), { recursive: true })
      yield* fs.writeFileString(target, finish({ path: name, content }))
    }
    const scope = path.join(root, 'app/node_modules/@acme')
    yield* fs.makeDirectory(scope, { recursive: true })
    yield* fs.symlink(path.join(root, 'petstore'), path.join(scope, 'petstore'))
    yield* fs.writeFileString(path.join(root, 'app/app.ts'), app)
    yield* fs.writeFileString(
      path.join(root, 'app/tsconfig.json'),
      JSON.stringify(appConfig),
    )
    return yield* compile(path.join(root, 'app'))
  }).pipe(
    Effect.scoped,
    Effect.provide(Layer.merge(NodeGeneratorPlatform, rendering)),
  )
