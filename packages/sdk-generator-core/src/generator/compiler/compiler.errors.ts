import * as Schema from 'effect/Schema'

/** Expected compiler boundary failures; defects and interruption remain separate. */
export class CompilerError extends Schema.TaggedError<CompilerError>()(
  'CompilerError',
  {
    operation: Schema.Literals(['parse', 'print', 'createFile']),
    message: Schema.String,
    cause: Schema.Defect(),
  },
) {}
