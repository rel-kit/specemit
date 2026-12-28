/**
 * Types for `archive-policy.ts`: whether a generator builds the in-memory zip
 * of the files it returns. Programmatic workflows keep the default bounded
 * archive; the CLI, which writes the files to a folder, omits it.
 */

/** How a generator treats the zip archive of its output files. */
export type ArchivePolicyValue =
  | {
      /** Build the stored zip and enforce `artifactLimits.outputBytes` on it. */
      readonly _tag: 'Bounded'
    }
  | {
      /** Build no zip: the result's archive is empty and no archive limit applies. */
      readonly _tag: 'Omitted'
    }
