---
'specemit': patch
---

Generated SDKs and MCP projects type-check on current TypeScript. TypeScript 5.9 and later rejected the bytes that `sdk/resources/resource.ts` passes to `File` and `Blob` (`Type 'Uint8Array<ArrayBufferLike>' is not assignable to type 'BlobPart'`), and TypeScript 7 also rejected the request body and token digest in the MCP project's `src/utils/http.ts`. Both now compile on TypeScript 5.5 and on 7. Runtime behavior does not change; regenerate to get the fix.
