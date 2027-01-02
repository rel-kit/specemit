/**
 * Types for the CLI spec harness: the canned HTTP responses a test platform
 * serves, the options of one simulated run, and its observable outcome.
 */
import type * as Layer from 'effect/Layer'
import type { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import type { ScriptedAnswers } from '../../src/services/prompter.types'
import type { SessionLayers } from '../../src/session.types'

/** One canned HTTP response. */
export type HttpReply = {
  /** Status code; defaults to 200. */
  readonly status?: number
  /** Response body. */
  readonly body?: string
  /** Response headers, such as a declared `content-length`. */
  readonly headers?: Readonly<Record<string, string>>
}

/** Serves a URL, optionally depending on the request headers. */
export type HttpRoute =
  | HttpReply
  | ((headers: Readonly<Record<string, string>>) => HttpReply)

/** A request the test HTTP client received. */
export type RecordedRequest = {
  /** Full URL, including the query string. */
  readonly url: string
  /** Request headers, lower-cased names. */
  readonly headers: Readonly<Record<string, string>>
}

/** Options for one simulated run. */
export type RunOptions = {
  /** Working directory; relative paths resolve against it. */
  readonly cwd: string
  /** Scripted answers; omitted means prompting is disabled. */
  readonly answers?: ScriptedAnswers
  /** Prompter to use instead of scripted `answers`. */
  readonly prompter?: SessionLayers['prompter']
  /** Use `Reporter.json` instead of `Reporter.plain`. */
  readonly json?: boolean
  /** Bytes piped to stdin. */
  readonly stdin?: string
  /** URLs the test HTTP client serves; anything else answers 404. */
  readonly http?: Readonly<Record<string, HttpRoute>>
  /** Which runtime's file system and path services to use; defaults to Node. */
  readonly runtime?: 'node' | 'bun'
  /** Whether stdin/stdout report a terminal (only `runCli` mode detection reads this). */
  readonly terminal?: boolean
  /** Process spawner; defaults to one that dies, so only specs that need `--verify` or `--format` provide one. */
  readonly spawner?: Layer.Layer<ChildProcessSpawner>
  /** Folder of the built preview viewer; defaults to the one the CLI finds itself. */
  readonly viewer?: string
  /** Replacement generator Layers, to simulate a missing compiler. */
  readonly generators?: SessionLayers['generators']
}

/** What a run printed and returned. */
export type RunOutcome = {
  /** Exit code. */
  readonly code: number
  /** Everything written to stdout. */
  readonly stdout: string
  /** Everything written to stderr. */
  readonly stderr: string
  /** Requests the test HTTP client received. */
  readonly requests: ReadonlyArray<RecordedRequest>
}
