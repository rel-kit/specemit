import type { WorkflowArtifact, ArtifactWorkflowResult } from './program.types'
export type { WorkflowArtifact, ArtifactWorkflowResult } from './program.types'
import * as Effect from 'effect/Effect'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { canonicalizeSpecification } from './specification'
import {
  artifactRequestSchema,
  type ArtifactRequest,
  type JobPhase,
} from './contracts'
import {
  artifactLimits,
  type ArtifactManifest,
  type ArtifactDiagnostic,
  type ArtifactFile,
  type JsonObject,
  type CanonicalOpenApi,
} from './types'
import { workflowFailure, stableJson, sha256 } from './core'
import { selectMcpOperations, specificationSelectionView } from './selection'
import {
  exportPostman,
  syncPostmanCollection,
  serializeCanonicalOpenApiEffect,
} from './postman'

/**
 * Validate a product workflow request and dispatch its canonical contract to the owning adapter.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param background - Whether the existing synchronous admission limits may be exceeded.
 * @param onPhase - Synchronous progress callback receiving retained workflow phase transitions.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 */
export const artifactProgram = Effect.fn('artifact.execute')(
  function* (
    input: ArtifactRequest,
    background = false,
    onPhase: (phase: JobPhase) => void = () => undefined,
  ) {
    const parsed = artifactRequestSchema.safeParse(input)
    if (!parsed.success)
      return yield* Effect.fail(
        workflowFailure(
          'INVALID_ARTIFACT_REQUEST',
          'input',
          'Invalid or unknown workflow fields.',
          undefined,
          400,
        ),
      )
    const request = parsed.data
    const bytes =
      new TextEncoder().encode(request.source.content).byteLength +
      (request.action === 'postman-sync'
        ? new TextEncoder().encode(request.collection.content).byteLength
        : 0)
    if (bytes > artifactLimits.uploadBytes)
      return yield* Effect.fail(
        workflowFailure(
          'INPUT_TOO_LARGE',
          'input',
          'Input exceeds 50 MiB.',
          undefined,
          413,
        ),
      )
    if (
      !background &&
      request.action !== 'inspect' &&
      bytes > artifactLimits.synchronousInputBytes
    )
      return {
        kind: 'background-required' as const,
        reason: 'input-size' as const,
      }
    onPhase('canonicalize')
    const canonical = yield* canonicalizeSpecification({
      content: request.source.content,
      ...(request.source.filename ? { filename: request.source.filename } : {}),
    })
    return yield* artifactFromCanonicalProgram(
      canonical,
      request,
      background,
      onPhase,
    )
  },
  (program) => observeOperation('artifact.execute', program),
)

/**
 * Internal canonical entry point. Public callers must use artifactProgram.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @param background - Whether the existing synchronous admission limits may be exceeded.
 * @param onPhase - Synchronous progress callback receiving retained workflow phase transitions.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 */
export const artifactFromCanonicalProgram = Effect.fn('artifact.fromCanonical')(
  function* (
    canonical: CanonicalOpenApi,
    input: ArtifactRequest,
    background = false,
    onPhase: (phase: JobPhase) => void = () => undefined,
  ) {
    const parsed = artifactRequestSchema.safeParse(input)
    if (!parsed.success)
      return yield* Effect.fail(
        workflowFailure(
          'INVALID_ARTIFACT_REQUEST',
          'input',
          'Invalid workflow fields.',
          undefined,
          400,
        ),
      )
    const request = parsed.data
    if (
      sha256(canonical.originalSource) !== canonical.rawSha256 ||
      sha256(stableJson(canonical.document)) !== canonical.canonicalSha256
    )
      return yield* Effect.fail(
        workflowFailure(
          'CANONICAL_INTEGRITY',
          'input',
          'Canonical snapshot integrity check failed.',
        ),
      )
    if (request.action === 'inspect')
      return {
        kind: 'inspection' as const,
        rawSha256: canonical.rawSha256,
        ...specificationSelectionView(canonical),
      }
    if (request.action === 'mcp') {
      onPhase('select')
      const selection = selectMcpOperations(
        canonical.operations,
        request.options,
      )

      /**
       * Blocking for SDK generation.
       */
      const blocking = selection.diagnostics.find(
        (diagnostic) => diagnostic.severity === 'error',
      )
      if (blocking)
        return yield* Effect.fail(
          workflowFailure(
            blocking.code,
            blocking.phase,
            blocking.message,
            blocking.pointer,
          ),
        )
      if (
        !background &&
        selection.selected.length > artifactLimits.synchronousTools
      )
        return {
          kind: 'background-required' as const,
          reason: 'tool-count' as const,
        }
      const { generateMcp } = yield* Effect.promise(() => import('./mcp'))
      const result = yield* generateMcp(canonical, request.options, onPhase)
      const { archive, ...metadata } = result
      return {
        kind: 'artifact',
        canonicalJson: stableJson(canonical.document),
        ...metadata,
        archiveBase64: Buffer.from(archive).toString('base64'),
        mediaType: 'application/zip',
      } satisfies WorkflowArtifact
    }
    if (request.action === 'scalar-reference') {
      onPhase('schemas')
      const { generateScalarReference } = yield* Effect.promise(
        () => import('./scalar'),
      )
      const result = yield* generateScalarReference(canonical)
      return {
        kind: 'artifact',
        canonicalJson: stableJson(canonical.document),
        mediaType: 'application/zip',
        ...result,
      } satisfies WorkflowArtifact
    }
    onPhase('convert')
    if (request.action === 'postman-export') {
      const result = yield* exportPostman(canonical, request.options)
      return {
        kind: 'artifact',
        canonicalJson: stableJson(canonical.document),
        ...result,
        files: [
          { path: result.filename, content: stableJson(result.collection) },
        ],
        mediaType: 'application/json',
      } satisfies WorkflowArtifact
    }
    if (request.action === 'postman-sync') {
      const result = yield* syncPostmanCollection(
        canonical,
        {
          content: request.collection.content,
          ...(request.collection.filename
            ? { filename: request.collection.filename }
            : {}),
        },
        request.options,
      )
      return {
        kind: 'artifact',
        canonicalJson: stableJson(canonical.document),
        ...result,
        files: [
          { path: result.filename, content: stableJson(result.collection) },
        ],
        mediaType: 'application/json',
      } satisfies WorkflowArtifact
    }
    const result = yield* serializeCanonicalOpenApiEffect(
      canonical,
      request.options.includeProvenance,
    )
    return {
      kind: 'artifact',
      canonicalJson: stableJson(canonical.document),
      ...result,
      files: [
        { path: result.filename, content: result.json },
        {
          path: result.filename.replace(/\.json$/, '.yaml'),
          content: result.yaml,
        },
      ],
      mediaType: 'application/json',
    } satisfies WorkflowArtifact
  },
)
