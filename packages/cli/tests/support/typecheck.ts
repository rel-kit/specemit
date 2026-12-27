/**
 * Type-checks generated SDK output with the real TypeScript compiler, for the
 * `sdk` spec. It reuses the generator's own verifier (`makeVerificationLive`,
 * which writes the files to a temporary project, links the compiler and type
 * packages and runs `tsc --noEmit`) over the Node platform, adding the
 * `zod` package the generated SDK imports, the CLI's own strict `tsconfig.json` (`sdkVerifyTsconfig`), and
 * ambient declarations for the third-party client package (`axios`), which is
 * not installed in this repository.
 */
import * as Effect from 'effect/Effect'
import { makeVerificationLive } from '@specemit/sdk-generator-core/generator/artifact-workflows/verification'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { resolveDependencyRoot } from '@specemit/sdk-generator-shared/dependencies.node'
import { sdkVerifyTsconfig } from '../../src/targets/sdk.verify'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'

/**
 * Run `tsc --noEmit` over generated files.
 * @param files - Contents keyed by relative path, as a snapshot of the output folder returns them.
 * @param declarations - Extra `.d.ts` files keyed by path, such as `axiosTypes`, for packages that are not installed here.
 * @returns A lazy check; fails with the generator's `ArtifactWorkflowError` when the compiler reports errors.
 */
export const typecheck = (
  files: Readonly<Record<string, string>>,
  declarations: Readonly<Record<string, string>> = {},
) =>
  Effect.gen(function* () {
    const verification = yield* VerificationService
    yield* verification.verify([
      ...Object.entries(files)
        .filter(([path]) => path.endsWith('.ts'))
        .map(([path, content]) => ({ path, content })),
      { path: 'tsconfig.json', content: sdkVerifyTsconfig },
      ...Object.entries(declarations).map(([path, content]) => ({
        path,
        content,
      })),
    ])
  }).pipe(
    Effect.provide(
      makeVerificationLive(
        () => ({ zod: resolveDependencyRoot('zod', import.meta.url) }),
        NodeGeneratorPlatform,
      ),
    ),
  )

/** Minimal declarations for the parts of `axios` the generated client uses. */
export const axiosTypes = `declare module 'axios' {
  export interface AxiosRequestConfig { [key: string]: any }
  export interface AxiosResponse<T = any> {
    data: T
    status: number
    statusText: string
    headers: any
    config: AxiosRequestConfig
  }
  export interface AxiosError<T = any> extends Error {
    response?: AxiosResponse<T>
    config?: AxiosRequestConfig
  }
  export interface AxiosInstance {
    (config: AxiosRequestConfig): Promise<AxiosResponse>
    request<T = any>(config: AxiosRequestConfig): Promise<AxiosResponse<T>>
  }
  const axios: AxiosInstance & {
    create(config?: AxiosRequestConfig): AxiosInstance
    isAxiosError(error: any): error is AxiosError
  }
  export default axios
}
`
