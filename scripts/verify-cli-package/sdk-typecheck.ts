/**
 * Type-checks a generated SDK with the TypeScript compiler installed beside
 * the packed CLI. The SDK is generated into the project, so its imports (such
 * as `zod`) resolve from the project's `node_modules`, the same way they would
 * in a user's repository. A throwaway `tsconfig.json` under `typecheck/` in the
 * project selects the SDK files; nothing is added to the generated folder.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import { InstalledCli } from './installed-cli.service'
import { OutputFailed } from './verify.errors'

/** Strict compiler options for a library SDK that targets any modern runtime. */
const compilerOptions = {
  target: 'ES2022',
  module: 'ESNext',
  moduleResolution: 'Bundler',
  lib: ['ES2022', 'DOM'],
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  types: [],
}

/**
 * Run `tsc --noEmit` over a generated SDK folder.
 * @param project - The project holding the installed `typescript`.
 * @param sdkFolder - Absolute folder of the generated `sdk/` target.
 * @param id - Short name for the throwaway config, such as `node-petstore-v3`.
 * @returns Nothing; fails with `CommandFailed` carrying the compiler's diagnostics, or `OutputFailed` when the config cannot be written.
 */
export const typecheckSdk = Effect.fn('typecheckSdk')(function* (
  project: string,
  sdkFolder: string,
  id: string,
) {
  const fs = yield* FileSystem.FileSystem
  const cli = yield* InstalledCli
  const config = path.join(project, 'typecheck', id, 'tsconfig.json')
  yield* fs.makeDirectory(path.dirname(config), { recursive: true }).pipe(
    Effect.andThen(
      fs.writeFileString(
        config,
        JSON.stringify({ compilerOptions, include: [`${sdkFolder}/**/*.ts`] }),
      ),
    ),
    Effect.mapError(
      (error) => new OutputFailed({ path: config, detail: error.message }),
    ),
  )
  yield* cli.runTool(project, 'typescript/bin/tsc', ['-p', config])
})
