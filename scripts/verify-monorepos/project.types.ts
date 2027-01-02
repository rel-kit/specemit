/** Types for the test projects in `project.files.ts` and `project.ts`. */

/** File contents by path relative to the project root. */
export type ProjectFiles = Readonly<Record<string, string>>

/** Hashes of a project's files by path, without installed or built ones. */
export type ProjectSnapshot = Readonly<Record<string, string>>
