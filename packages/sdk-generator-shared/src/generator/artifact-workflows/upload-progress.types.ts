import type { z } from 'zod'
import type { uploadProgressEventSchema } from './upload-progress.schemas'

/**
 * Upload progress event contract used by portable generator contracts.
 */
export type UploadProgressEvent = z.infer<typeof uploadProgressEventSchema>

/**
 * Report upload progress contract used by portable generator contracts.
 * @param event - Progress or lifecycle event to publish or inspect.
 * @returns Completion after the synchronous state change or validation.
 */

export type ReportUploadProgress = (
  event: Omit<UploadProgressEvent, 'at'>,
) => void
