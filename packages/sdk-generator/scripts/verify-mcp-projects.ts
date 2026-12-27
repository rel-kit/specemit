import * as Effect from 'effect/Effect'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer as createNetServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { canonicalizeSpecification } from '../src/generator/artifact-workflows/specification'
import { generateMcp } from '../src/generator/artifact-workflows/mcp'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import { VerificationHarnessService } from './verification-harness.service'

/**
 * Main used by mcp generation and execution.
 */
const main = Effect.scoped(
  Effect.gen(function* () {
    const harness = yield* VerificationHarnessService
    const run = harness.run
    // Trusted repository fixture only. Production generation never installs or executes output.
    /**
     * Canonical used by MCP generation and execution.
     */
    const canonical = yield* canonicalizeSpecification({
      content: yield* Effect.tryPromise(() =>
        readFile(
          path.resolve(
            import.meta.dirname,
            '../fixtures/artifact-workflows/compatibility.json',
          ),
          'utf8',
        ),
      ),
    })

    /**
     * Root used by MCP generation and execution.
     */
    const root = path.resolve(import.meta.dirname, '../../..')

    /**
     * Free port for MCP generation and execution.
     * @returns A Promise resolving to `number`; rejections retain the boundary's error translation.
     */
    const freePort = () =>
      new Promise<number>((resolve, reject) => {
        const server = createNetServer()
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => {
          const address = server.address()
          if (!address || typeof address === 'string') {
            server.close()
            reject(new Error('Unable to reserve a local port.'))
            return
          }
          server.close((error) =>
            error ? reject(error) : resolve(address.port),
          )
        })
      })

    /**
     * Directory used by MCP generation and execution.
     */
    const directory = yield* harness.temporaryDirectory('specemit-fresh-mcp-')

    /**
     * Image used by MCP generation and execution.
     */
    const image = `specemit-fixture-${process.pid}`
    // Container/image cleanup is a Scope finalizer, including typed failure and interruption.
    yield* Effect.addFinalizer(() =>
      run(
        ['docker', 'rm', '-f', `${image}-stdio`, `${image}-http`],
        directory,
      ).pipe(
        Effect.ignore,
        Effect.andThen(
          run(['docker', 'image', 'rm', '-f', image], directory).pipe(
            Effect.ignore,
          ),
        ),
      ),
    )
    try {
      const artifact = yield* generateMcp(canonical, {
        transport: 'both',
        includeDockerfile: true,
      })
      const archivePath = path.join(directory, 'artifact.zip')
      yield* Effect.tryPromise(() => writeFile(archivePath, artifact.archive))
      yield* run(
        [
          'python3',
          '-c',
          `import sys,zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
 names=archive.namelist()
 assert len(names) == len(set(names))
 assert archive.testzip() is None
 assert 'src/index.ts' in names
 assert not {'manifest.json','tools.json','runtime-definition.json','compatibility-report.json'} & set(names)
 archive.extractall(sys.argv[2])`,
          archivePath,
          directory,
        ],
        directory,
      )
      yield* Effect.tryPromise(() => rm(archivePath))
      // No workspace symlink: missing generated dependencies must fail here.
      yield* run(['bun', 'install', '--ignore-scripts'], directory)
      yield* run(['bun', 'run', 'build'], directory)
      const check = path.join(directory, 'protocol-check.mjs')
      yield* Effect.tryPromise(() =>
        writeFile(
          check,
          `
      import { Client } from ${JSON.stringify(path.join(root, 'node_modules/@modelcontextprotocol/client/dist/index.mjs'))};
      import { StdioClientTransport } from ${JSON.stringify(path.join(root, 'node_modules/@modelcontextprotocol/client/dist/stdio.mjs'))};
      import assert from 'node:assert/strict';
      const client = new Client({name:'fresh-project-check',version:'1.0.0'});
      try {
        await client.connect(new StdioClientTransport({ command: process.argv[2], args: process.argv.slice(3) }));
        assert.deepEqual((await client.listTools()).tools.map(t => t.name), ['health','getPet','updatePet']);
      } finally { await client.close(); }
    `,
        ),
      )
      for (const runtime of ['node', 'bun'])
        yield* run(
          ['node', check, runtime, path.join(directory, 'dist/index.js')],
          directory,
        )
      yield* run(['node', check, 'bun', 'run', 'start:stdio'], directory)
      const httpCheck = path.join(directory, 'http-check.mjs')
      yield* Effect.tryPromise(() =>
        writeFile(
          httpCheck,
          `
      import { Client, StreamableHTTPClientTransport } from ${JSON.stringify(path.join(root, 'node_modules/@modelcontextprotocol/client/dist/index.mjs'))};
      import assert from 'node:assert/strict';
      const endpoint = new URL(process.argv[2]);
      const token = process.argv[3];
      const headers = token ? { Authorization: 'Bearer ' + token } : undefined;
      let ready = false;
      for (let attempt = 0; attempt < 50; attempt++) {
        try { if ((await fetch(new URL('/health', endpoint))).ok) { ready = true; break; } } catch {}
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      assert.equal(ready, true, 'HTTP health endpoint did not start');
      const client = new Client({name:'fresh-http-check',version:'1.0.0'});
      try {
        await client.connect(new StreamableHTTPClientTransport(endpoint, { requestInit: { headers } }));
        assert.deepEqual((await client.listTools()).tools.map(t => t.name), ['health','getPet','updatePet']);
        assert.deepEqual((await client.callTool({name:'health',arguments:{}})).structuredContent, {data:null});
      } finally { await client.close(); }
    `,
        ),
      )
      const upstream = yield* Effect.acquireRelease(
        Effect.sync(() =>
          Bun.serve({
            hostname: '127.0.0.1',
            port: 0,
            /**
             * Fetch for MCP generation and execution.
             * @returns The `Response` result.
             */
            fetch: () => new Response(null, { status: 204 }),
          }),
        ),
        (server) => Effect.sync(() => server.stop(true)),
      )
      try {
        for (const script of ['dev', 'start']) {
          const localPort = yield* Effect.tryPromise(() => freePort())
          const localHttp = yield* harness.start(
            ['bun', 'run', script],
            directory,
            {
              PATH: process.env.PATH ?? '',
              HOME: process.env.HOME ?? '',
              LANG: 'C.UTF-8',
              SPECEMIT_API_BASE_URL: `http://127.0.0.1:${upstream.port}`,
              SPECEMIT_MCP_PORT: String(localPort),
            },
          )
          try {
            yield* run(
              ['node', httpCheck, `http://127.0.0.1:${localPort}/mcp`],
              directory,
            )
            if (script === 'dev')
              yield* run(
                [
                  'bunx',
                  '@modelcontextprotocol/inspector',
                  '--cli',
                  '--server-url',
                  `http://127.0.0.1:${localPort}/mcp`,
                  '--transport',
                  'http',
                  '--method',
                  'tools/list',
                ],
                directory,
              )
          } finally {
            yield* localHttp.kill({ killSignal: 'SIGTERM' })
            yield* Effect.exit(localHttp.exitCode)
          }
        }
      } finally {
        upstream.stop(true)
      }
      yield* Effect.logInfo(
        'isolated install, strict build, stdio, dev/start HTTP, and MCP Inspector passed',
      )
      yield* run(['docker', 'build', '-t', image, '.'], directory, 300000)
      yield* run(
        [
          'node',
          check,
          'docker',
          'run',
          '--rm',
          '--name',
          `${image}-stdio`,
          '-i',
          image,
          'node',
          'dist/index.js',
        ],
        directory,
      )
      const dockerPort = yield* Effect.tryPromise(() => freePort())
      yield* run(
        [
          'docker',
          'run',
          '-d',
          '--rm',
          '--name',
          `${image}-http`,
          '-p',
          `127.0.0.1:${dockerPort}:8787`,
          '-e',
          'SPECEMIT_MCP_HOST=0.0.0.0',
          '-e',
          'SPECEMIT_MCP_TOKEN=container-test',
          image,
          'bun',
          '-e',
          `const upstream=Bun.serve({hostname:'127.0.0.1',port:3001,fetch:()=>new Response(null,{status:204})});const child=Bun.spawn(['node','dist/index.js','--http'],{env:{...process.env,SPECEMIT_API_BASE_URL:'http://127.0.0.1:3001'},stdout:'inherit',stderr:'inherit'});process.on('SIGTERM',()=>child.kill('SIGTERM'));try{await child.exited}finally{upstream.stop(true)}`,
        ],
        directory,
      )
      yield* run(
        [
          'node',
          httpCheck,
          `http://127.0.0.1:${dockerPort}/mcp`,
          'container-test',
        ],
        directory,
      )
      yield* Effect.logInfo('Docker stdio and HTTP protocol passed')
    } finally {
      // The executable Scope owns container, process and directory finalizers.
    }
  }),
)
BunRuntime.runMain(main.pipe(Effect.provide(VerificationHarnessService.layer)))
