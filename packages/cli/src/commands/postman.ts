/**
 * `specemit postman [spec]`: converts the specification to a Postman
 * collection in `<out>/postman/`. Options resolve flag → `postman` block in
 * the config → default (`tags`, `fallback`, `example`, no auth info). The
 * `sync` subcommand (`postman-sync.ts`) updates an existing collection.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { PostmanTarget } from '../targets'
import {
  PostmanExamples,
  PostmanFolders,
  PostmanRequestNames,
} from '../targets/postman.schemas'
import { commandContext } from './context'
import { specArgument } from './inspect'
import { postmanSyncCommand } from './postman-sync'
import { runTargets } from './run-targets'
import { resolvePostmanOptions } from './target-options'

/** `postman`-specific options. */
const postmanFlags = {
  spec: specArgument,
  folders: Flag.Literals('folders', PostmanFolders.literals).pipe(
    Flag.withDescription('Group requests by tags or paths (default: tags)'),
    Flag.optional,
  ),
  requestNames: Flag.Literals(
    'request-names',
    PostmanRequestNames.literals,
  ).pipe(
    Flag.withDescription(
      'Name requests after the URL or a fallback (default: fallback)',
    ),
    Flag.optional,
  ),
  examples: Flag.Literals('examples', PostmanExamples.literals).pipe(
    Flag.withDescription(
      'Take example values from examples or schemas (default: example)',
    ),
    Flag.optional,
  ),
  includeAuth: Flag.Boolean('include-auth').pipe(
    Flag.withDescription(
      'Include authentication info in examples (default: off)',
    ),
    Flag.optional,
  ),
}

/** `specemit postman`. */
export const postmanCommand = Command.make(
  'postman',
  postmanFlags,
  Effect.fn('cli.postman')(function* (flags) {
    const context = yield* commandContext()
    const postman = yield* PostmanTarget
    const options = resolvePostmanOptions(
      {
        folders: Option.getOrUndefined(flags.folders),
        requestNames: Option.getOrUndefined(flags.requestNames),
        examples: Option.getOrUndefined(flags.examples),
        includeAuth: Option.getOrUndefined(flags.includeAuth),
      },
      context.config,
    )
    yield* runTargets({
      command: 'postman',
      targets: ['postman'],
      label: 'the Postman collection',
      spec: flags.spec,
      context,
      plan: (canonical) =>
        Effect.map(postman.plan(canonical, options), (plan) => [plan]),
    })
  }),
).pipe(
  Command.withDescription('Generate a Postman collection'),
  Command.withExamples([
    {
      command: 'specemit postman ./openapi.json --folders paths',
      description: 'Group requests by path',
    },
  ]),
  Command.withSubcommands([postmanSyncCommand]),
)
