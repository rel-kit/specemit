/**
 * Chooses how one run talks to the user and builds the run's service graph.
 * Prompting is allowed only when stdin and stdout are terminals, `CI` is unset
 * (or `false`/`0`), and neither `--yes`/`-y` nor `--json` appears before a `--`
 * terminator; the flags are scanned from argv here because the Prompter and
 * Reporter must exist before `effect/cli` parses. `sessionLayer` composes the
 * chosen Prompter and Reporter with the CLI services over the platform; the
 * generator-backed targets (`sdk`, `scalar`, `mcp`) share one `GeneratorRuntime`,
 * which specs may replace through `SessionLayers.generators`.
 */
import * as Config from 'effect/Config'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'
import * as Stdio from 'effect/Stdio'
import { PreviewSite } from './preview/preview-site.service'
import { ConfigFile } from './services/config-file.service'
import { OutputWriter } from './services/output-writer.service'
import { Prompter } from './services/prompter.service'
import { Reporter } from './services/reporter.service'
import { SpecSource } from './services/spec-source.service'
import { Workspace } from './services/workspace.service'
import { GeneratorRuntime } from './targets/generator-runtime'
import { DocsTarget } from './targets/docs.target'
import { McpTarget } from './targets/mcp.target'
import { OpenApiTarget } from './targets/openapi.target'
import { PostmanTarget } from './targets/postman.target'
import { ScalarTarget } from './targets/scalar.target'
import { SdkTarget } from './targets/sdk.target'
import type { RunMode, SessionLayers } from './session.types'
export type * from './session.types'

/**
 * Whether a flag appears in argv before the `--` terminator.
 * @param argv - Command-line arguments.
 * @param names - Flag spellings to look for.
 * @returns `true` when any spelling is present.
 */
const hasFlag = (
  argv: ReadonlyArray<string>,
  names: ReadonlyArray<string>,
): boolean => {
  const end = argv.indexOf('--')
  return (end === -1 ? argv : argv.slice(0, end)).some((arg) =>
    names.includes(arg),
  )
}

/**
 * Detect the run mode from argv, the terminal and the `CI` variable.
 * @param argv - Command-line arguments.
 * @returns The mode; reads `Stdio` and the `CI` config value.
 */
export const detectRunMode = Effect.fn('cli.detectRunMode')(function* (
  argv: ReadonlyArray<string>,
) {
  const stdio = yield* Stdio.Stdio
  const json = hasFlag(argv, ['--json'])
  const yes = hasFlag(argv, ['--yes', '-y'])
  const terminal =
    (yield* stdio.stdinIsTerminal) && (yield* stdio.stdoutIsTerminal)
  const ci = yield* Config.option(Config.String('CI')).pipe(
    Effect.orElseSucceed(() => Option.none()),
  )
  const inCi =
    Option.isSome(ci) && !['', 'false', '0'].includes(ci.value.toLowerCase())
  const interactive = terminal && !inCi && !yes && !json
  if (json) return { interactive, output: 'json' } satisfies RunMode
  return {
    interactive,
    output: interactive ? 'interactive' : 'plain',
  } satisfies RunMode
})

/**
 * The Reporter Layer for an output mode.
 * @param output - Output mode.
 * @returns The matching Layer.
 */
const reporterFor = (output: RunMode['output']) => {
  switch (output) {
    case 'json':
      return Reporter.json
    case 'interactive':
      return Reporter.interactive
    case 'plain':
      return Reporter.plain
  }
}

/**
 * The Prompter and Reporter Layers for a detected mode.
 * @param mode - Detected run mode.
 * @returns Clack prompts only when interactive; otherwise prompting is disabled.
 */
export const sessionLayersFor = (mode: RunMode): SessionLayers => ({
  prompter: mode.interactive ? Prompter.layer : Prompter.disabled,
  reporter: reporterFor(mode.output),
})

/**
 * Compose the CLI services for one run.
 * @param layers - Prompter and Reporter to use.
 * @returns A Layer exposing every CLI service; it needs only the platform.
 */
export const sessionLayer = (layers: SessionLayers) => {
  // The generator-backed targets share one `GeneratorRuntime` per run.
  const generated = Layer.mergeAll(
    SdkTarget.layer,
    DocsTarget.layer,
    ScalarTarget.layer,
    McpTarget.layer,
  ).pipe(Layer.provide(layers.generators ?? GeneratorRuntime.layer))
  const services = Layer.mergeAll(
    SpecSource.layer,
    OutputWriter.layer,
    ConfigFile.layer,
    Workspace.layer,
    OpenApiTarget.layer,
    PostmanTarget.layer,
    generated,
  )
  // The preview rebuilds MCP tools with `SpecSource` and `McpTarget`, so it sits on top.
  return PreviewSite.layer.pipe(
    Layer.provideMerge(services),
    Layer.provideMerge(Layer.merge(layers.prompter, layers.reporter)),
  )
}
