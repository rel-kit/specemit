/**
 * Entry objects of the SDKs generated from the runtime fixtures under
 * `tests/fixtures/openapi`, one per fixture: the resources and methods a
 * runtime spec calls after `runtime-harness.ts` imported the generated SDK.
 * They are re-exported from `runtime-harness.ts` beside the harness types.
 */
import type { Method, RawClient } from './runtime-harness.types'

/** Entry object generated from `form-body-follows-encoding.json`. */
export interface CustomersSdk {
  /** Raw request helper. */
  readonly client: RawClient

  /** Resource generated from the `customers` tag. */
  readonly customers: Record<'listCustomers' | 'createCustomer', Method>
}

/** Entry object generated from `multipart-accepts-files.json`. */
export interface UploadsSdk {
  /** Resource generated from the `uploads` tag. */
  readonly uploads: Record<
    'uploadAttachment' | 'uploadDocument' | 'uploadScan' | 'uploadComposed',
    Method
  >
}

/** Entry object generated from `response-body-by-media-type.json`. */
export interface ReportsSdk {
  /** Raw request helper. */
  readonly client: RawClient

  /** Resource generated from the `reports` tag. */
  readonly reports: Record<
    'getReport' | 'createReport' | 'checkReport' | 'getFeed' | 'ping',
    Method
  >
}

/** Entry object generated from `request-body-several-media-types.json`. */
export interface ConfigMapsSdk {
  /** Resource generated from the `configmaps` tag. */
  readonly configmaps: Record<
    | 'patchConfigMap'
    | 'replaceConfigMap'
    | 'createConfigMap'
    | 'patchConfigMapStatus'
    | 'replaceConfigMapStatus',
    Method
  >
}

/** Entry object generated from `redirect-declared-by-operation.json`. */
export interface FilesSdk {
  /** Resource generated from the `files` tag. */
  readonly files: Record<'downloadArchive' | 'getFile', Method>
}

/** Entry object generated from `dictionary-of-referenced-values.json`. */
export interface PetsByNameSdk {
  /** Resource generated from the `/pets` path. */
  readonly pets: Record<'listPetsByName', Method>
}

/** Entry object generated from `event-stream-success-response.json`. */
export interface ChatSdk {
  /** Resource generated from the `/chat` paths. */
  readonly chat: Record<'createChat' | 'getChat', Method> & {
    /** Nested resource generated from `/chat/events`. */
    readonly events: Record<'streamEvents', Method>
  }
}

/** Entry object generated from `request-body-only-wildcard.json`. */
export interface PodsSdk {
  /** Resource generated from the `pods` tag. */
  readonly pods: Record<'replacePod' | 'uploadPodLog', Method>
}
