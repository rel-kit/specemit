## Why

Generated Markdown is currently an expiring snapshot: developers can read it, but cannot improve it without leaving Specemit, and uploading a newer OpenAPI document can only create another disconnected snapshot. Before adding Postman, MCP, or other conversions, Specemit needs one durable project model that preserves developer edits while safely accepting regenerated content.

## What Changes

- Replace newly generated saved-document records with durable, no-login projects. Each project has a link-readable public ID and a separate high-entropy edit capability kept in that browser, so one browser can remember multiple recent projects without an account.
- Store each project's source OpenAPI document and every generated Markdown/MDX/code artifact as an individual content-addressed object in a private Cloudflare R2 bucket; revision and update JSON records contain metadata and object references only.
- Make the selected generated Markdown or MDX document editable as one visual Tiptap surface. An authorized browser activates **Edit document**, edits the complete rendered document, then saves or cancels one document revision.
- Keep the accepted OpenAPI source, generated SDK/code artifacts, and API Reference input read-only. A documentation edit changes only the selected hosted `.md` or `.mdx` artifact and never changes SDK-generator input or output code.
- Attribute every documentation artifact as **SDK** or **User** with its last-edited time. Do not imply authenticated human identity.
- Treat every replacement OpenAPI upload as a staged review between the current published revision and the incoming generated result. Apply non-conflicting changes to the staged preview, but never publish—even when conflict-free—until the owner applies the update.
- Add a GitHub-inspired file review using `@pierre/diffs`, with current/staged columns for the raw source and every generated artifact. Only user-overridden prose can conflict; per-conflict and bulk choices are rendered through the existing shadcn design system. Apply creates one atomic project revision, while Discard leaves the current revision unchanged.
- Add optimistic revision checks so stale tabs cannot silently overwrite newer saved edits or a concurrently completed spec update.
- Keep the current generator deterministic: an unchanged project with no user overrides still materializes the same generated documentation bytes, and generated SDK/code artifacts continue to come from the uploaded OpenAPI source.
- **BREAKING** New projects no longer use the 30-day Supabase saved-record model or the five-entry remembered-docs cookie. Existing saved records remain read-only through their current expiry window and may be reopened and copied into a new project; this change does not bulk-migrate or extend them.
- Defer raw source-mode editing, Specemit SDK writes, Postman conversion, MCP generation, authenticated identities/roles, and live cursor-based co-editing until the project and reconciliation contract is proven.

## Capabilities

### New Capabilities

- `editable-generated-docs`: Durable no-auth projects, visual editing and provenance, revision-safe persistence, public viewing, and three-way reconciliation of replacement OpenAPI uploads.

### Modified Capabilities

None.

## Impact

- Affected generator code: structured documentation preview/model and Markdown/MDX materialization under `packages/sdk-generator/src/generator/generate/docs/`, with fixture-backed byte-parity and semantic-identity coverage.
- Affected server code: docs contracts, routes, generation orchestration, and persistence adapters under `apps/docs/server/api/`; production storage moves to a private Cloudflare R2 profile while the local filesystem remains the development/test adapter.
- Affected UI code: generated-docs project loading, recent-project browser state, full-document visual editing, save status, source badges, replacement upload, and conflict resolution under `apps/docs/app/upload-demo/` and the project route.
- New runtime dependencies are limited to the R2 conditional-write client, pinned Tiptap packages (including the official table extension needed by generated documents), pinned `node-diff3@3.2.1` for three-way document reconciliation, and pinned `@pierre/diffs@1.3.5` for diff rendering; no custom diff engine, CMS, or realtime collaboration service is introduced.
- Operational impact: provision a private R2 bucket and scoped credentials, configure same-origin project APIs and unauthenticated abuse limits, and retain the legacy saved-docs read path for one existing expiry window.
