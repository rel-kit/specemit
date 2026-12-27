import type {
  UploadProgressEvent,
  ReportUploadProgress,
} from './upload-progress.types'
export type {
  UploadProgressEvent,
  ReportUploadProgress,
} from './upload-progress.types'
export {
  uploadProgressEventSchema,
  uploadProgressEventsSchema,
} from './upload-progress.schemas'

/**
 * Keep milestones, replacing repeated counter reports within the current stage.
 * @param events - Retained events in publication order.
 * @param event - Progress or lifecycle event to publish or inspect.
 * @returns The computed result under the existing portable generator contract.
 */
export const appendUploadProgress = (
  events: UploadProgressEvent[],
  event: UploadProgressEvent,
): UploadProgressEvent[] => {
  const last = events.at(-1)
  return [
    ...(last?.stage === event.stage &&
    last.status === event.status &&
    last.message === event.message
      ? events.slice(0, -1)
      : events),
    event,
  ].slice(-24)
}
