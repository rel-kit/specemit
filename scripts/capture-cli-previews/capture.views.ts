/**
 * The `specemit preview` pages the program captures: the five views in the
 * site's navigation order, one operation page of Docs after its overview, and the settings every capture shares. The routes
 * match the landing page's `previewShots`. Constants only.
 */
import type { CaptureSettings, PreviewView } from './capture.types'

/** Every capture, with the four the guide pages also show flagged. */
export const previewViews: ReadonlyArray<PreviewView> = [
  { id: 'docs', route: '/', inGuide: true, embedsScalar: false },
  {
    id: 'operation',
    route: '/?page=pet/get-pet-by-id',
    inGuide: false,
    embedsScalar: false,
  },
  {
    id: 'api-reference',
    route: '/?view=reference',
    inGuide: false,
    embedsScalar: false,
  },
  { id: 'scalar', route: '/?view=scalar', inGuide: true, embedsScalar: true },
  { id: 'mcp', route: '/?view=mcp', inGuide: true, embedsScalar: false },
  {
    id: 'postman',
    route: '/?view=postman',
    inGuide: true,
    embedsScalar: false,
  },
]

/**
 * Viewport and pixel density; the PNGs are 1440×1000 because the landing page
 * and the guide declare that size and reserve their frames with it.
 */
export const captureSettings: CaptureSettings = {
  width: 1440,
  height: 1000,
  deviceScaleFactor: 1,
}

/** Targets generated into the temporary project: every target the preview shows. */
export const generatedTargets: ReadonlyArray<string> = [
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
  'openapi',
]
