/**
 * The six `specemit preview` views the program captures, in the preview
 * site's navigation order, and the settings every capture shares. The routes
 * match the landing page's `previewShots`; the API Reference route is the
 * Petstore "Finds Pets by status" operation page. Constants only.
 */
import type {
  CaptureSettings,
  PreviewTheme,
  PreviewView,
} from './capture.types'

/** Every view, with the four the guide pages also show flagged. */
export const previewViews: ReadonlyArray<PreviewView> = [
  { id: 'docs', route: '/', inGuide: true, embedsScalar: false },
  { id: 'sdk', route: '/sdk', inGuide: false, embedsScalar: false },
  {
    id: 'api-reference',
    route: '/reference/pet/find-pets-by-status',
    inGuide: false,
    embedsScalar: false,
  },
  { id: 'scalar', route: '/scalar', inGuide: true, embedsScalar: true },
  { id: 'mcp', route: '/mcp', inGuide: true, embedsScalar: false },
  { id: 'postman', route: '/postman', inGuide: true, embedsScalar: false },
]

/** Both appearances, light first. */
export const previewThemes: ReadonlyArray<PreviewTheme> = ['light', 'dark']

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
