## Why

The active product still presents and publishes itself as SWTOSDK, while the approved product identity is Specemit. The generated-docs experience also lacks curated examples and a source-faithful, read-only OpenAPI reference, making users supply a document before they can evaluate the complete workflow.

## What Changes

- **BREAKING** Rename active first-party workspaces from `@swtosdk/*` to `@specemit/*`, remove the old namespace without aliases, and rename active product, runtime, generated-output, cookie, and local-storage identifiers without migration behavior.
- Add a typed, server-owned catalog containing exactly one reviewed OpenAPI 3.0 JSON demo and one OpenAPI 3.1 YAML demo.
- Add typed Elysia/oRPC list and process procedures that accept stable demo IDs and route selected local fixtures through the existing upload generation and persistence path.
- Add a responsive `/demos` catalog that opens successful results in the existing generated-docs workspace.
- Add a shared `openApiReference` success payload for uploads, demos, and authorized saved-document reopen, reconstructed from the accepted or stored original source without duplicate persistence.
- Add a read-only **API Reference** tab using a pinned compatible Fumadocs OpenAPI integration with live requests explicitly disabled.
- Replace the landing hero stripe with a static CSS dot/circle pattern and update active navigation and documentation for Specemit, demos, and the read-only reference view.
- Add regression, workflow, browser, accessibility, parity-audit, and service-cleanup verification across the approved OpenAPI 3.0/3.1 fixtures.

## Capabilities

### New Capabilities

- `specemit-product-identity`: Defines the clean Specemit package/product rename, persisted-identifier break, active-surface audit, generated branding, and branded landing/navigation behavior.
- `curated-openapi-demos`: Defines the safe public demo catalog, stable-ID processing API, shared generation/persistence behavior, and `/demos` user workflow.
- `generated-openapi-reference`: Defines the shared OpenAPI reference payload, authorized reconstruction, read-only generated-workspace tab, and source-fidelity requirements for OpenAPI 3.0 and 3.1.

### Modified Capabilities

None.

## Impact

- Affects root workspace metadata and lockfile; active code, tests, scripts, README, and current docs under `apps/**` and `packages/**`; and generated banner/parity expectations.
- Extends the shared contracts package, existing Elysia docs router, upload/persistence pipeline, docs oRPC client, generated workspace, and landing/navigation surfaces.
- Adds two checked-in demo marks and reuses existing SDK-generator fixtures; no public URL fetching, new server, new persistence store, or live API proxy is introduced.
- Requires a mutually compatible pinned `fumadocs-openapi`, `fumadocs-ui`, `fumadocs-core`, and peer-dependency set.
- Leaves historical specifications, archived changes, prior plans/evidence, Git history, hosted repository naming, vendored repositories, and old persisted references unchanged.
