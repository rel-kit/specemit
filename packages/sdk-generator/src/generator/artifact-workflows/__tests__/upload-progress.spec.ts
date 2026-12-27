import { expect, test } from 'bun:test'
import {
  appendUploadProgress,
  type UploadProgressEvent,
} from '../upload-progress'

test('progress coalesces counters without losing stage milestones', () => {
  let events: UploadProgressEvent[] = [
    {
      stage: 'validate',
      status: 'succeeded',
      at: new Date().toISOString(),
      message: 'Validated',
    },
  ]
  for (let count = 0; count <= 1000; count++)
    events = appendUploadProgress(events, {
      stage: 'docs',
      status: 'running',
      message: 'Pages',
      at: new Date().toISOString(),
      completed: count,
      total: 1000,
    })
  expect(events).toHaveLength(2)
  expect(events[1]!.completed).toBe(1000)
  for (let count = 0; count < 100; count++)
    events = appendUploadProgress(events, {
      stage: count % 2 ? 'sdk' : 'docs',
      status: 'running',
      at: new Date().toISOString(),
      message: 'Working',
    })
  expect(events).toHaveLength(24)
})
