/** Captured safe compiler diagnostics from an invocation-owned logger. */
export interface CompilerLog {
  /** Emitted severity after the fiber's minimum level is applied. */
  readonly level: string

  /** Structured operation, outcome, duration and workload attributes. */
  readonly annotations: Readonly<Record<string, unknown>>

  /** Generic lifecycle/outcome message without source content. */
  readonly message: unknown
}
