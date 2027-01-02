/**
 * Contracts for the `OutputWriter` service: commit options, the per-target
 * change set computed against the previous manifest, and the commit result
 * commands report. Paths in results are relative to the target folder.
 */
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as Option from 'effect/Option'
import type * as Path from 'effect/Path'
import type {
  ManifestInvalid,
  OutputConflict,
  OutputWriteFailed,
  UsageError,
} from '../errors'
import type { SpecDiagnostic } from '../errors.types'
import type { OutputLayout } from '../layout/layout.types'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { TargetNameValue } from './config-file.types'
import type { LoadedSpec } from './spec-source.types'
import type { TargetPlan } from '../targets/target.types'

/** How to commit plans. */
export type CommitOptions = {
  /** Output folder as the user gave it, resolved against the working directory. */
  readonly outDir: string
  /** Overwrite or keep files the manifest does not list instead of stopping (`--force`). */
  readonly force: boolean
  /** Compute and report changes without touching the disk (`--dry-run`). */
  readonly dryRun: boolean
  /** Where the targets go; the default layout when absent. */
  readonly layout?: OutputLayout | undefined
}

/** What a commit does to one target folder. */
export type TargetChanges = {
  /** Target name. */
  readonly target: TargetNameValue
  /** Files that will be new. */
  readonly created: ReadonlyArray<string>
  /** Owned files whose contents change. */
  readonly changed: ReadonlyArray<string>
  /** Owned files no longer produced, which are removed. */
  readonly deleted: ReadonlyArray<string>
  /** Owned files that stay byte-identical. */
  readonly unchanged: number
}

/** A target plan whose paths are as the manifest records them. */
export type PlacedPlan = TargetPlan & {
  /** Folder below the package or output folder that the paths are relative to; empty for that folder itself. */
  readonly folder: string
}

/** A target's changes plus the unowned files that are in its way. */
export type TargetDiff = TargetChanges & {
  /** Folder the paths are relative to, as in `PlacedPlan`. */
  readonly folder: string
  /** Files on disk the previous manifest does not list for this target: all of them in the default layout, those the plan needs to write in the monorepo layout. */
  readonly unowned: ReadonlyArray<string>
}

/** One folder with a manifest and the targets a commit puts there. */
export type PackagePlans = {
  /** Folder as the user gave it. */
  readonly root: string
  /** Targets that go there, in plan order. */
  readonly plans: ReadonlyArray<PlacedPlan>
}

/** A folder's commit, computed and checked but not applied. */
export type PreparedPackage = PackagePlans & {
  /** Absolute folder. */
  readonly directory: string
  /** Manifest path for display. */
  readonly manifestDisplay: string
  /** Encoded manifest. */
  readonly manifest: string
  /** Diffs of `plans`, in the same order. */
  readonly diffs: ReadonlyArray<TargetDiff>
  /** Whether a file or the manifest differs from what is on disk. */
  readonly changes: boolean
  /** What `package.json` keeps or gains; empty in the default layout. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
}

/** What a folder holds before a commit. */
export type PreviousState = {
  /** Its manifest, if any. */
  readonly manifest: Option.Option<ManifestDocument>
  /** Plans to commit; `package.json` already holds the user's entries. */
  readonly plans: ReadonlyArray<PlacedPlan>
  /** What `package.json` keeps or gains. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
}

/** A package folder of the monorepo layout that a commit covered. */
export type CommittedPackage = {
  /** Folder as configured. */
  readonly folder: string
  /** Manifest path for display. */
  readonly manifest: string
  /** Targets written there. */
  readonly targets: ReadonlyArray<TargetNameValue>
}

/** Outcome of `OutputWriter.commit`. */
export type CommitResult = {
  /** Output folder as given. */
  readonly outDir: string
  /** Manifest path for display. */
  readonly manifest: string
  /** Whether this was a dry run. */
  readonly dryRun: boolean
  /** Whether anything on disk changed. */
  readonly written: boolean
  /** Changes per committed target, in plan order. */
  readonly targets: ReadonlyArray<TargetChanges>
  /** `FORMAT_SKIPPED_LARGE` or `FORMAT_FAILED` for a manifest that was written as encoded; empty otherwise. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
  /** Every package folder covered and what its `package.json` keeps or gains; only in the monorepo layout. */
  readonly packages?: {
    readonly folders: ReadonlyArray<CommittedPackage>
    readonly diagnostics: ReadonlyArray<SpecDiagnostic>
  }
}

/** Every failure a commit can end with. */
export type CommitError =
  | OutputConflict
  | ManifestInvalid
  | OutputWriteFailed
  | UsageError

/** Writes target plans and the manifest; see `OutputWriter`. */
export type OutputWriterShape = {
  /**
   * Write one or several plans and one manifest.
   * @param plans - Targets to write; other targets in the manifest are kept.
   * @param spec - The specification they were generated from.
   * @param options - Output folder, `--force` and `--dry-run`.
   */
  readonly commit: (
    plans: ReadonlyArray<TargetPlan>,
    spec: LoadedSpec,
    options: CommitOptions,
  ) => Effect.Effect<CommitResult, CommitError>
}

/** Platform services the writer captures when its Layer is built. */
export type OutputWriterDeps = {
  /** Platform file system. */
  readonly fs: FileSystem.FileSystem
  /** Platform path service. */
  readonly path: Path.Path
}

/** One staged file and where the commit moves it. */
export type StagedMove = {
  /** Absolute path in the staging folder. */
  readonly from: string
  /** Absolute destination in the output folder. */
  readonly to: string
  /** Destination relative to the output folder, for messages. */
  readonly display: string
}
