/**
 * `specemit convert [spec]`: writes the normalized OpenAPI 3.1 document as
 * `openapi/openapi.json`, `openapi/openapi.yaml` or both from any supported
 * input, including a Postman collection. It is the first command built on the
 * target seam: load once with `SpecSource`, plan with `OpenApiTarget`, commit
 * with `writePlans`. `--format` and `--provenance` resolve flag → `openapi`
 * block in the config → default (`both`, off).
 */
import * as Effect from 'effect/Effect'
import { Command, Flag } from 'effect/cli'
import { Reporter } from '../services/reporter.service'
import { SpecSource } from '../services/spec-source.service'
import { withFormatting } from '../targets/format-files'
import { OpenApiTarget } from '../targets/openapi.target'
import { resolveRunLayout } from '../layout/run-layout'
import { commandContext } from './context'
import { specArgument } from './inspect'
import { resolveInput, resolveOutDir, resolveWithDefault } from './resolve'
import { writePlans } from './write-plans'

/** `convert`-specific options. */
const convertFlags = {
  spec: specArgument,
  format: Flag.Literals('format', ['json', 'yaml', 'both']).pipe(
    Flag.withDescription(
      'Files to write: json, yaml or both (default: both, or "openapi.format" in the config)',
    ),
    Flag.optional,
  ),
  provenance: Flag.Boolean('provenance').pipe(
    Flag.withDescription(
      'Add an x-specemit-provenance block with the source format and hash (default: off)',
    ),
    Flag.optional,
  ),
}

/** `specemit convert`. */
export const convertCommand = Command.make(
  'convert',
  convertFlags,
  Effect.fn('cli.convert')(function* ({ spec, format, provenance }) {
    const context = yield* commandContext()
    const reporter = yield* Reporter
    const specSource = yield* SpecSource
    const openapi = yield* OpenApiTarget
    yield* reporter.intro('specemit convert')
    const input = yield* resolveInput(spec, context)
    const outDir = yield* resolveOutDir(context)
    const layout = yield* resolveRunLayout(context, outDir, ['openapi'])
    const options = {
      format: resolveWithDefault(
        format,
        context.config.openapi?.format,
        'both',
      ),
      provenance: resolveWithDefault(
        provenance,
        context.config.openapi?.provenance,
        false,
      ),
    }
    const loaded = yield* reporter.task(
      'Validating specification',
      specSource.load(input, context.loadOptions),
    )
    const plan = yield* reporter.task(
      'Serializing OpenAPI 3.1',
      openapi
        .plan(loaded.canonical, options)
        .pipe(withFormatting(context.format)),
    )
    const result = yield* writePlans(
      'convert',
      [plan],
      loaded,
      context,
      outDir,
      layout,
    )
    yield* reporter.outro(result.dryRun ? 'Dry run complete.' : 'Done.')
  }),
).pipe(
  Command.withDescription(
    'Write the normalized OpenAPI 3.1 document as JSON, YAML or both',
  ),
  Command.withExamples([
    {
      command: 'specemit convert ./swagger.json -o ./generated',
      description: 'Upgrade Swagger 2.0 to OpenAPI 3.1',
    },
    {
      command: 'specemit convert ./api.postman_collection.json --format both',
      description: 'Convert a Postman collection',
    },
  ]),
)
