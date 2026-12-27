import type { GenerationJob, GenerationJobView, JobPhase } from './contracts'

/**
 * Job policy used by portable generator contracts.
 */
export const jobPolicy = {
  leaseMs: 60_000,
  renewMs: 15_000,
  attempts: 3,
  concurrency: 1,
} as const

/**
 * Job view for portable generator contracts.
 * @param job - Persisted job state used to evaluate an allowed transition.
 * @returns The computed result under the existing portable generator contract.
 */
export const jobView = (job: GenerationJob): GenerationJobView => {
  const {
    lease: _lease,
    requestKey: _request,
    artifactKey: _artifact,
    cacheKey: _cache,
    ...view
  } = job
  return view
}

/**
 * Claim generation job for portable generator contracts.
 * @param job - Persisted job state used to evaluate an allowed transition.
 * @param owner - Importing module URL used for declared-dependency resolution.
 * @param now - Injected current time used for deterministic timestamps and expiry calculations.
 * @returns The computed result under the existing portable generator contract.
 */
export const claimGenerationJob = (
  job: GenerationJob,
  owner: string,
  now: number,
): GenerationJob | undefined => {
  if (
    job.state !== 'queued' &&
    !(job.state === 'running' && job.lease && job.lease.expiresAt <= now)
  )
    return undefined
  if (job.attempt >= jobPolicy.attempts) {
    const { lease: _lease, ...expired } = job
    return {
      ...expired,
      state: 'failed',
      phase: 'complete',
      updatedAt: new Date(now).toISOString(),
      completedAt: new Date(now).toISOString(),
      diagnostics: [
        {
          code: 'JOB_ATTEMPTS_EXHAUSTED',
          severity: 'error',
          phase: 'worker',
          message: 'Worker recovery attempts were exhausted.',
        },
      ],
    }
  }
  return {
    ...job,
    state: 'running',
    attempt: job.attempt + 1,
    phase: 'canonicalize',
    startedAt: job.startedAt ?? new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    lease: { owner, expiresAt: now + jobPolicy.leaseMs },
  }
}

/**
 * Renew generation job for portable generator contracts.
 * @param job - Persisted job state used to evaluate an allowed transition.
 * @param owner - Importing module URL used for declared-dependency resolution.
 * @param now - Injected current time used for deterministic timestamps and expiry calculations.
 * @param phase - Workflow phase used for public progress or diagnostic attribution.
 * @returns The computed result under the existing portable generator contract.
 */
export const renewGenerationJob = (
  job: GenerationJob,
  owner: string,
  now: number,
  phase: JobPhase,
): GenerationJob | undefined =>
  job.state === 'running' &&
  job.lease?.owner === owner &&
  job.lease.expiresAt > now
    ? {
        ...job,
        phase,
        updatedAt: new Date(now).toISOString(),
        lease: { owner, expiresAt: now + jobPolicy.leaseMs },
      }
    : undefined

/**
 * Cancel generation job for portable generator contracts.
 * @param job - Persisted job state used to evaluate an allowed transition.
 * @param now - Injected current time used for deterministic timestamps and expiry calculations.
 * @returns The computed result under the existing portable generator contract.
 */
export const cancelGenerationJob = (
  job: GenerationJob,
  now: number,
): GenerationJob => {
  if (!['queued', 'running'].includes(job.state)) return job
  const { lease: _lease, ...cancelled } = job
  return {
    ...cancelled,
    state: 'cancelled',
    updatedAt: new Date(now).toISOString(),
    completedAt: new Date(now).toISOString(),
  }
}
