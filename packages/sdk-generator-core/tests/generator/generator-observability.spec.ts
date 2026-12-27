import type {
  CapturedLog,
  CapturedSpan,
} from './generator-observability.spec.types'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from '@effect/vitest'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Layer from 'effect/Layer'
import * as Logger from 'effect/Logger'
import * as Option from 'effect/Option'
import * as References from 'effect/References'
import * as Tracer from 'effect/Tracer'
import path from 'node:path'

import { initConfigs } from '@specemit/sdk-generator-core'
import {
  createClientProgram,
  GeneratorLive,
} from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'

/**
 * Package root used by regression verification.
 */
const packageRoot = fileURLToPath(
  new URL('../../../sdk-generator/', import.meta.url),
)

/**
 * Build capture logger while retaining the regression verification conventions.
 * @param logs - Captured structured log records used by this assertion.
 * @returns The `Logger.Logger<unknown, void>` result.
 */
const createCaptureLogger = (logs: CapturedLog[]) =>
  Logger.make((options) => {
    logs.push({
      annotations: options.fiber.getRef(References.CurrentLogAnnotations),
      level: String(options.logLevel),
      message: options.message,
    })
  })

/**
 * Build capture tracer while retaining the regression verification conventions.
 * @param spans - Captured trace spans used by this assertion.
 * @returns The `References.Tracer` result.
 */
const createCaptureTracer = (spans: CapturedSpan[]) => {
  let nextId = 0

  return Tracer.make({
    /**
     * Span for regression verification.
     * @param options - Options controlling this operation under the owning domain contract.
     * @returns The `CapturedSpan` result.
     */
    span: (options) => {
      nextId += 1
      let status: Tracer.SpanStatus = {
        _tag: 'Started',
        startTime: options.startTime,
      }
      const attributes = new Map<string, unknown>()
      const links = [...options.links]
      const span: CapturedSpan = {
        _tag: 'Span',
        /**
         * Add links for regression verification.
         * @param newLinks - Additional documentation links allocated by this update.
         * @returns Completion after the synchronous state change or validation.
         */
        addLinks: (newLinks) => {
          links.push(...newLinks)
        },
        annotations: Context.empty(),
        /**
         * Attribute for regression verification.
         * @param key - Identity used for lookup, matching or stable indexing.
         * @param value - Value examined or transformed by the declared operation.
         * @returns Completion after the synchronous state change or validation.
         */
        attribute: (key, value) => {
          attributes.set(key, value)
        },
        attributes,
        /**
         * End for regression verification.
         * @param endTime - Injected completion time used for elapsed-duration accounting.
         * @param exit - Completion outcome inspected for success, failure or interruption.
         * @returns Completion after the synchronous state change or validation.
         */
        end: (endTime, exit) => {
          status = {
            _tag: 'Ended',
            endTime,
            exit: exit as Exit.Exit<unknown, unknown>,
            startTime: options.startTime,
          }
        },
        /**
         * Event for regression verification.
         * @returns Completion after the synchronous state change or validation.
         */
        event: () => {},
        kind: options.kind,
        links,
        name: options.name,
        parent: options.parent,
        sampled: options.sampled,
        spanId: `span-${nextId}`,
        /**
         * Status used by regression verification.
         */
        get status() {
          return status
        },
        traceId: 'trace-1',
      }
      spans.push(span)
      return span
    },
  })
}

describe('Generator observability', () => {
  it('emits safe logs and spans for a successful dry run', async () => {
    const logs: CapturedLog[] = []
    const spans: CapturedSpan[] = []
    const [config] = await initConfigs({
      client: 'fetch',
      debug: true,
      dryRun: true,
      input: path.join(packageRoot, 'fixtures', 'petstore-v3.json'),
      output: path.join(packageRoot, 'generated', 'observability-dry-run'),
      useOptions: false,
    })

    if (!config) {
      throw new Error('Expected observability config to initialize.')
    }

    const [client] = await Effect.runPromise(
      createClientProgram([config]).pipe(
        Effect.provide(GeneratorLive),
        Effect.provide(Logger.layer([createCaptureLogger(logs)])),
        Effect.provideService(References.MinimumLogLevel, 'Debug'),
        Effect.withTracer(createCaptureTracer(spans)),
      ),
    )

    /**
     * Span names for regression verification.
     */
    const spanNames = spans.map((span) => span.name)
    expect(spanNames).toContain('sdk.generator.run')
    expect(spanNames).toContain('sdk.generator.input')
    expect(spanNames).toContain('sdk.generator.parse')
    expect(spanNames).toContain('sdk.generator.issues')
    expect(spanNames).toContain('sdk.generator.templates')
    expect(spanNames).toContain('sdk.generator.artifactPlanning')
    expect(spanNames).toContain('sdk.generator.artifactWriting')

    /**
     * Run span for regression verification.
     */
    const runSpan = spans.find((span) => span.name === 'sdk.generator.run')
    expect(runSpan?.attributes.get('sdk.client')).toBe('fetch')
    expect(runSpan?.attributes.get('sdk.dryRun')).toBe(true)
    expect(runSpan?.attributes.get('sdk.output.language')).toBe('typescript')
    expect(runSpan?.attributes.get('sdk.output.path')).toBe(config.output.path)
    expect(runSpan?.attributes.get('sdk.input.identity')).toBe(config.input)
    expect(runSpan?.attributes.get('sdk.artifact.count')).toBe(
      client?.generatedArtifacts?.length,
    )
    expect(runSpan?.attributes.get('sdk.issue.count')).toBe(
      client?.issues?.length ?? 0,
    )
    expect(runSpan?.attributes.get('sdk.operation.ids')).toEqual(
      expect.arrayContaining(['getPetById']),
    )

    /**
     * Debug log for regression verification.
     */
    const debugLog = logs.find((log) =>
      String(log.message).includes('debug mode enabled'),
    )

    /**
     * Warning log for regression verification.
     */
    const warningLog = logs.find((log) =>
      String(log.message).includes('useOptions set to false'),
    )
    expect(debugLog).toMatchObject({
      annotations: {
        'sdk.client': 'fetch',
        'sdk.dryRun': true,
        'sdk.output.language': 'typescript',
      },
      level: 'Debug',
    })
    expect(warningLog).toMatchObject({
      annotations: {
        'sdk.client': 'fetch',
        'sdk.dryRun': true,
        'sdk.output.language': 'typescript',
      },
      level: 'Warn',
    })

    const serializedDiagnostics = JSON.stringify({
      logs,
      spans: spans.map((span) => ({
        attributes: Object.fromEntries(span.attributes),
        name: span.name,
        parent:
          Option.isSome(span.parent) && span.parent.value._tag === 'Span'
            ? span.parent.value.name
            : null,
      })),
    })
    expect(serializedDiagnostics).not.toContain('"paths"')
    expect(serializedDiagnostics).not.toContain('Authorization')
    expect(serializedDiagnostics).not.toContain('headers')
    expect(serializedDiagnostics).not.toContain('process.env')
    expect(serializedDiagnostics).not.toContain('export class')
  }, 20_000)
})
