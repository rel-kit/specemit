/**
 * What the SDK target adds to its files so the real verifier can type-check
 * them. The verifier writes the files to a temporary project and runs
 * `tsc --noEmit --project tsconfig.json`, but a generated SDK ships no
 * tsconfig of its own, so `--verify` supplies a strict one (target ES2022,
 * bundler resolution, Node and Bun types, `.ts` imports allowed) next to the
 * SDK's files. The extra file is used only for the check and is never part of
 * the plan.
 */
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFile } from './target.types'

/** Strict compiler settings the generated SDK is checked with. */
export const sdkVerifyTsconfig = JSON.stringify({
  compilerOptions: {
    target: 'ES2022',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    allowImportingTsExtensions: true,
    lib: ['ES2022', 'DOM'],
    types: ['node', 'bun-types'],
  },
  include: ['**/*.ts'],
})

/**
 * Build the verifier's input from planned SDK files.
 * @param files - Planned SDK files.
 * @param leaveLine - Whether each file gets an empty first line, where the written file has `// @ts-nocheck`, so that reported line numbers are those of the written file.
 * @returns The TypeScript files plus the verification `tsconfig.json`.
 */
export const verificationFiles = (
  files: ReadonlyArray<TargetFile>,
  leaveLine = false,
): ReadonlyArray<ArtifactFile> => [
  ...files
    .filter((file) => file.path.endsWith('.ts'))
    .map(({ path, content }) => ({
      path,
      content: `${leaveLine ? '\n' : ''}${String(content)}`,
    })),
  { path: 'tsconfig.json', content: sdkVerifyTsconfig },
]
