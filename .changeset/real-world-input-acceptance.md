---
'specemit': patch
---

Accept more real-world specifications. OpenAPI 3.2 documents now load and are normalized to OpenAPI 3.1, with a diagnostic for each 3.2-only construct that is dropped. Conformance findings that do not stop generation (OpenAI, Kubernetes, DigitalOcean, Vercel, Cloudflare) are reported as warnings that name the failed rule and its pointer instead of rejecting the document. Array-form `items` (draft-04 tuples, as in the Slack Web API) is normalized to `prefixItems` and generated as a tuple validator.
