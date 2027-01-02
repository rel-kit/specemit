/**
 * Types derived from `manifest.schemas.ts` for code that reads or builds the
 * manifest: the whole document, one target's record and the source block.
 */
import type { LayoutName } from '../layout/layout.types'
import type {
  Manifest,
  ManifestSource,
  ManifestTarget,
  ManifestTargets,
} from './manifest.schemas'

/** A decoded `specemit.manifest.json`. */
export type ManifestDocument = typeof Manifest.Type

/** One target's options and owned files. */
export type ManifestTargetRecord = typeof ManifestTarget.Type

/** All recorded targets, keyed by target name. */
export type ManifestTargetsRecord = typeof ManifestTargets.Type

/** The manifest's source block. */
export type ManifestSourceRecord = typeof ManifestSource.Type

/** Folders a manifest's source path is computed from, and the layout it records. */
export type ManifestContext = {
  /** Absolute output folder. */
  readonly outDir: string
  /** Absolute working directory the run resolved relative paths against. */
  readonly cwd: string
  /** Layout to record; absent for the default one. */
  readonly layout?: LayoutName | undefined
}
