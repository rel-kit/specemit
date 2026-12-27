/**
 * The directory every relative path on the command line resolves against:
 * the specification argument, `--out`, `--config` and the discovered config
 * file. It defaults to the process working directory; specs provide a temporary
 * folder instead so they never touch the repository or change the process cwd.
 */
import * as Context from 'effect/Context'

/** Base for relative paths; defaults to the process working directory. */
export class WorkingDirectory extends Context.Reference<string>(
  'specemit/cli/WorkingDirectory',
  { defaultValue: () => process.cwd() },
) {}
