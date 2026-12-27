import { z } from 'zod'

/**
 * Executable validation contract for upload progress event at the portable generator contracts boundary.
 */
export const uploadProgressEventSchema = z.object({
  stage: z.enum(['validate', 'sdk', 'docs']),
  status: z.enum(['running', 'succeeded', 'skipped', 'warning']),
  message: z.string().max(500),
  at: z.string().datetime(),
  completed: z.number().int().nonnegative().optional(),
  total: z.number().int().nonnegative().optional(),
  operationCount: z.number().int().nonnegative().optional(),
  version: z.string().max(100).optional(),
})

/**
 * Executable validation contract for upload progress events at the portable generator contracts boundary.
 */
export const uploadProgressEventsSchema = z
  .array(uploadProgressEventSchema)
  .max(24)
