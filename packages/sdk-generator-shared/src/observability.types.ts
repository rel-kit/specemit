/**
 * Derive numeric workload fields from successful domain results without exposing input data.
 * @typeParam A - Successful operation value whose counts are measured.
 * @param value - Completed result; field names must be module-owned constants.
 * @returns Nonnegative finite counts, such as files, operations or output bytes.
 */
export type OperationWorkload<A> = (
  value: A,
) => Readonly<Record<string, number>>
