/**
 * Shared helpers for the validator-emitter specs. A shape fixture under
 * `tests/fixtures/schema-emitter` holds one JSON Schema construct found in a
 * public contract, the values it must accept and reject, and the pointers of
 * the constraints the emitter is expected to leave out. `emitShape` runs the
 * real emitter for one backend and evaluates the emitted source, including
 * the component definitions it references, with the real Zod or Valibot
 * library, so a spec asserts on validator behavior rather than on source text.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as v from 'valibot'
import * as z from 'zod/v4'
import { createMcpSchemaEmitter } from '../../src/generator/generate/schemaEmitter'
import type {
  Direction,
  JsonObject,
  SchemaBackend,
} from '../../src/generator/generate/schemaEmitter.types'
import type {
  EmittedShape,
  Sample,
  Shape,
} from './schema-emitter-harness.types'

/**
 * Read one shape fixture.
 * @param name - File name under `tests/fixtures/schema-emitter`, without `.json`.
 * @returns The parsed fixture; a missing file throws and fails the test as a defect.
 */
export const loadShape = (name: string): Shape =>
  JSON.parse(
    readFileSync(
      fileURLToPath(
        new URL(`../fixtures/schema-emitter/${name}.json`, import.meta.url),
      ),
      'utf8',
    ),
  )

/**
 * Turn the emitter's module-level definitions into local declarations.
 * @param definitions - `export const Name[: Type] = ...;` statements.
 * @returns The same statements without `export` and type annotations, so they
 * run inside a function body.
 */
const localDefinitions = (definitions: string): string =>
  definitions.replace(/export const (\w+)(?:: [^=]+)? =/g, 'const $1 =')

/**
 * Emit a schema and build a predicate from the real validator library.
 * @param backend - Validator library to emit for and evaluate with.
 * @param schema - JSON Schema to emit.
 * @param options - Document the schema's references resolve against, and the
 * direction to emit for; an empty document and `input` by default.
 * @returns The predicate and the emitter's findings.
 */
export const emitShape = (
  backend: SchemaBackend,
  schema: JsonObject,
  options: {
    /** Document the schema's `$ref`s resolve against. */
    readonly document?: JsonObject | undefined
    /** Request (`input`, the default) or response (`output`) validation. */
    readonly direction?: Direction
  } = {},
): EmittedShape => {
  const emitter = createMcpSchemaEmitter(options.document ?? {}, backend)
  const expression = emitter.emit(
    schema,
    options.direction ?? 'input',
    '/schema',
  )
  const body = `${localDefinitions(emitter.definitions())}\nreturn ${expression}`
  if (backend === 'zod') {
    const validator: z.ZodType = new Function('z', body)(z)
    return {
      valid: (sample: Sample) => validator.safeParse(sample).success,
      diagnostics: emitter.diagnostics,
    }
  }
  const validator: v.GenericSchema = new Function('v', body)(v)
  return {
    valid: (sample: Sample) => v.safeParse(validator, sample).success,
    diagnostics: emitter.diagnostics,
  }
}
