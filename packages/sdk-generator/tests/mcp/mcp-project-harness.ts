/**
 * Harness for specs that run a generated MCP project. `callGeneratedTool`
 * canonicalizes an inline contract, generates its MCP project with a verifier
 * that accepts every file, writes the project to a scoped folder under
 * `tests/__generated__` (ignored by git; inside this package so the
 * project's imports of `zod` and `@modelcontextprotocol/server` resolve),
 * imports the generated `src/server.ts`, connects an MCP client over an
 * in-memory transport and calls one tool. The folder is removed and both ends
 * are closed when the scope closes. Upstream requests go to the stubbed
 * `fetch` in the config, so nothing reaches the network.
 */
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import * as Schema from 'effect/Schema'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { makeGeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import {
  McpAssetsService,
  McpGenerationService,
} from '@specemit/sdk-generator-mcp'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { canonicalizeSpecification } from '../../src/generator/artifact-workflows/specification'
import type {
  ServerConfig,
  ServerModule,
  ToolOutcome,
} from './mcp-project-harness.types'
export type * from './mcp-project-harness.types'

/** Folder that holds the generated project while a test runs. */
const generatedRoot = fileURLToPath(
  new URL('../__generated__', import.meta.url),
)

/** MCP generation whose verifier accepts every file; Layer construction failures become defects. */
const unverified = McpGenerationService.layer.pipe(
  Layer.provide(
    Layer.mergeAll(
      McpAssetsService.layer,
      Layer.succeed(VerificationService, { verify: () => Effect.void }),
      makeGeneratorLive(NodeGeneratorPlatform),
    ),
  ),
  // A broken generator configuration is a defect of the test setup, not a failure under test.
  Layer.orDie,
)

/** The error envelope a generated tool serializes into its text content. */
const ToolErrorText = Schema.fromJsonString(
  Schema.Struct({ error: Schema.Struct({ code: Schema.String }) }),
)

/**
 * Generate the project of a contract, write it to disk and import its server module.
 * @param contract - OpenAPI document as JSON text.
 * @returns A lazy scoped Effect yielding the imported module; fails with the generator's typed error. Needs `McpGenerationService`, `FileSystem`, `Path` and a `Scope` that removes the files.
 */
const importProject = Effect.fn('test.mcp.importProject')(function* (
  contract: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const canonical = yield* canonicalizeSpecification({
    content: contract,
    filename: 'contract.json',
  })
  const { files } = yield* (yield* McpGenerationService).generate(canonical)
  yield* fs.makeDirectory(generatedRoot, { recursive: true })
  const root = yield* fs.makeTempDirectoryScoped({
    directory: generatedRoot,
    prefix: 'mcp-project-',
  })
  yield* Effect.forEach(
    files,
    (file) =>
      Effect.gen(function* () {
        const target = path.join(root, file.path)
        yield* fs.makeDirectory(path.dirname(target), { recursive: true })
        yield* fs.writeFileString(target, file.content)
      }),
    { discard: true },
  )
  const entry = pathToFileURL(path.join(root, 'src/server.ts')).href
  const module: ServerModule = yield* Effect.promise(
    () => import(/* @vite-ignore */ entry),
  )
  return module
})

/**
 * Connect a client to a generated server for the life of the scope.
 * @param module - Imported `src/server.ts`.
 * @param config - Config for `createServer`, with the stubbed `fetch`.
 * @returns A lazy scoped Effect yielding the connected client; both ends are closed when the scope closes.
 */
const connect = (module: ServerModule, config: ServerConfig) =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      const server = module.createServer(config)
      const client = new Client({ name: 'specemit-tests', version: '1.0.0' })
      const [serverSide, clientSide] = InMemoryTransport.createLinkedPair()
      await server.connect(serverSide)
      await client.connect(clientSide)
      return { client, server }
    }),
    ({ client, server }) =>
      Effect.promise(async () => {
        await client.close()
        await server.close()
      }),
  ).pipe(Effect.map(({ client }) => client))

/**
 * Generate a contract's MCP project, start its server and call one tool without arguments.
 * @param contract - OpenAPI document as JSON text.
 * @param tool - Tool name, the operation's SDK method name.
 * @param config - Config for `createServer`, with the stubbed `fetch`.
 * @returns A lazy Effect yielding whether the tool reported an error and with which code; it fails with the generator's typed error when the project cannot be generated.
 */
export const callGeneratedTool = (
  contract: string,
  tool: string,
  config: ServerConfig,
) =>
  Effect.gen(function* () {
    const client = yield* connect(yield* importProject(contract), config)
    const result = yield* Effect.promise(() =>
      client.callTool({ name: tool, arguments: {} }),
    )
    const text = result.content.find((part) => part.type === 'text')?.text
    const envelope = yield* Schema.decodeEffect(ToolErrorText)(
      text ?? '{}',
    ).pipe(Effect.option)
    const outcome: ToolOutcome = {
      isError: result.isError === true,
      code: Option.getOrUndefined(
        Option.map(envelope, (value) => value.error.code),
      ),
    }
    return outcome
  }).pipe(
    Effect.scoped,
    Effect.provide(unverified),
    Effect.provide(NodeGeneratorPlatform),
  )
