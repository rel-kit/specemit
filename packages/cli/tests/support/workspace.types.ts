/** Types for the workspace spec support. */
import type { JsonRecord } from '../../src/json.types'

/** A repository's files by path; an object stands for a JSON file. */
export type RepositoryFiles = Readonly<Record<string, string | JsonRecord>>
