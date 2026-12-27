/**
 * Builds `data.js`, the only input the composition reads besides the PNGs: the
 * landing page's real session transcript (`cli-session.ts`), the 152 file
 * lines of the run it was taken from and the output of a real `specemit
 * preview` (both saved under `scripts/cli-walkthrough/transcripts/`), and the
 * preview views from `preview-media.ts`, each with the capture (light or dark,
 * alternating) the film shows. Nothing in it is written by hand.
 */
import { cliSession } from '../../apps/docs/app/components/landing/cli-session'
import { previewShots } from '../../apps/docs/app/components/landing/preview-media'
import type { WalkthroughShot } from './walkthrough.types'

/**
 * Pick the shots the film shows: views alternate light, dark, light, …
 * @returns One shot per preview view, in navigation order.
 */
export const walkthroughShots = (): ReadonlyArray<WalkthroughShot> =>
  previewShots.map((shot, index) => {
    const theme = index % 2 === 0 ? 'light' : 'dark'
    return {
      id: shot.id,
      label: shot.label,
      route: shot.route,
      theme,
      src: `assets/shots/${shot.id}-${theme}.png`,
    }
  })

/**
 * The text of `data.js`.
 * @param files - The file lines of the real `generate` run.
 * @param preview - The lines `specemit preview` printed before its server logs.
 * @returns JavaScript assigning `window.WALK`.
 */
export const dataScript = (
  files: ReadonlyArray<string>,
  preview: ReadonlyArray<string>,
): string =>
  `window.WALK = ${JSON.stringify({ session: cliSession, files, preview, shots: walkthroughShots() }, null, 2)}\n`
