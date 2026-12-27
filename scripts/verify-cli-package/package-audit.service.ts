/**
 * The `PackageAudit` service: reads the installed package (the same files the
 * tarball carried) and applies the audit rules. `contents` decodes the packed
 * `package.json` with `effect/Schema` and checks it with the tarball's file
 * list; `imports` scans the built entry files with TypeScript's lexical import
 * scanner, which reads import declarations, dynamic `import()` and `require()`
 * calls but not text inside strings (the bundle embeds generated source), and
 * compares every bare specifier with the declared dependencies.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Schema from 'effect/Schema'
import ts from 'typescript'
import type { PackageAuditShape } from './package-audit.types'
import {
  fileProblems,
  manifestProblems,
  undeclaredImports,
} from './package-audit.rules'
import { OutputFailed } from './verify.errors'
export type * from './package-audit.types'

const dependencies = Schema.optional(
  Schema.Record(Schema.String, Schema.String),
)

/** The fields of `package.json` the rules read. */
const ManifestFile = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    version: Schema.String,
    private: Schema.optional(Schema.Boolean),
    bin: dependencies,
    exports: Schema.optional(
      Schema.Record(
        Schema.String,
        Schema.Union([
          Schema.String,
          Schema.Record(Schema.String, Schema.String),
        ]),
      ),
    ),
    dependencies,
    optionalDependencies: dependencies,
    peerDependencies: dependencies,
  }),
)

/**
 * Read and decode the installed `package.json`.
 * @param installed - The installed package folder.
 * @returns The manifest; `OutputFailed` when it is missing or malformed.
 */
const readManifest = Effect.fn('PackageAudit.readManifest')(
  function* (installed: string) {
    const fs = yield* FileSystem.FileSystem
    const text = yield* fs.readFileString(path.join(installed, 'package.json'))
    return yield* Schema.decodeUnknownEffect(ManifestFile)(text)
  },
  Effect.mapError(
    (error) =>
      new OutputFailed({ path: 'package.json', detail: error.message }),
  ),
)

/**
 * Collect every import specifier of the top-level built files.
 * @param installed - The installed package folder.
 * @returns Specifiers from `dist/*.js` and `dist/*.d.ts` (not the copied assets).
 */
const readSpecifiers = Effect.fn('PackageAudit.readSpecifiers')(
  function* (installed: string) {
    const fs = yield* FileSystem.FileSystem
    const dist = path.join(installed, 'dist')
    const names = (yield* fs.readDirectory(dist)).filter(
      (name) => name.endsWith('.js') || name.endsWith('.d.ts'),
    )
    const texts = yield* Effect.forEach(
      names,
      (name) => fs.readFileString(path.join(dist, name)),
      { concurrency: 4 },
    )
    return texts.flatMap((text) =>
      ts
        .preProcessFile(text, true, true)
        .importedFiles.map((file) => file.fileName),
    )
  },
  Effect.mapError(
    (error) => new OutputFailed({ path: 'dist', detail: error.message }),
  ),
)

/** Audits the packed package's contents and imports. */
export class PackageAudit extends Context.Service<
  PackageAudit,
  PackageAuditShape
>()('specemit/verify/PackageAudit') {
  /** Capture the file system once; both operations run with it. */
  static readonly make = Effect.gen(function* () {
    const services = yield* Effect.context<FileSystem.FileSystem>()
    const contents: PackageAuditShape['contents'] = (report, installed) =>
      readManifest(installed).pipe(
        Effect.map((manifest) => [
          ...fileProblems(report.files),
          ...manifestProblems(manifest, report.files),
        ]),
        Effect.provideContext(services),
      )
    const imports: PackageAuditShape['imports'] = (installed) =>
      Effect.zipWith(
        readManifest(installed),
        readSpecifiers(installed),
        (manifest, specifiers) => undeclaredImports(specifiers, manifest),
      ).pipe(Effect.provideContext(services))
    return PackageAudit.of({ contents, imports })
  })

  /** The live Layer; needs `FileSystem`. */
  static readonly layer = Layer.effect(this, this.make)
}
