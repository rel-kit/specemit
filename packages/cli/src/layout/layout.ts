/**
 * The one place that decides where a target's files go. `OutputWriter`, the
 * manifest and the preview all ask `placeTarget`, so a layout is described
 * here and nowhere else. Pure and synchronous.
 */
import type { TargetNameValue } from '../services/config-file.types'
import type { LayoutName, OutputLayout, TargetPlace } from './layout.types'

/** The layout used when the configuration sets none. */
export const separateLayout: OutputLayout = { kind: 'separate' }

/**
 * Find where a target goes.
 * @param layout - Layout of the run.
 * @param outDir - Output folder as the user gave it.
 * @param target - Target name.
 * @returns The folder with its manifest, the folder its paths start from, and their prefix.
 */
export const placeTarget = (
  layout: OutputLayout,
  outDir: string,
  target: TargetNameValue,
): TargetPlace => {
  if (layout.kind === 'separate')
    return { root: outDir, folder: target, prefix: '' }
  switch (target) {
    case 'sdk':
      return { root: outDir, folder: '', prefix: '' }
    case 'mcp':
      return { root: layout.mcpOut ?? outDir, folder: '', prefix: '' }
    default:
      return { root: outDir, folder: '', prefix: `references/${target}/` }
  }
}

/**
 * Name a layout as the manifest records it.
 * @param layout - Layout of the run.
 * @returns `monorepo`, or nothing for the default layout, whose manifests have no such key.
 */
export const recordedLayout = (layout: OutputLayout): LayoutName | undefined =>
  layout.kind === 'monorepo' ? 'monorepo' : undefined
