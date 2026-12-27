## Why

The current Specemit landing page has the right product content, but its visual system is not as refined, structured, or cohesive as the requested Firecrawl PDF Inspector reference. This change makes the full page feel more polished while preserving the existing product message and upload workflow.

## What Changes

- Redesign the complete landing page from header through footer using the Firecrawl reference as the visual target: narrow centered shell, subtle grid background, crisp borders, strong black/orange contrast, dense technical sections, and numbered section markers.
- Preserve the current Specemit content and product claims while changing layout, backgrounds, spacing, colors, upload drop area presentation, package/demo surfaces, workflow timeline, comparison, FAQ, remembered-docs area, and footer treatment.
- Restructure the landing implementation into focused React components under the docs app instead of keeping the page as one large presentation component.
- Keep using the existing React, shadcn-compatible `@specemit/ui` components, Tailwind styles, Lucide icons, and existing upload/session behavior.
- Add verification requirements covering typecheck/lint/build, browser rendering at desktop and mobile sizes, visual comparison against the provided reference, upload/drop-area behavior, overflow, accessibility basics, console/network health, and cleanup of any started service or browser session.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `specemit-product-identity`: strengthen the landing page visual and verification requirements for the current Specemit discovery surface.

## Impact

- Affected code: `apps/docs/app/page.tsx`, `apps/docs/app/upload-demo/production-landing.tsx`, `apps/docs/app/upload-demo/upload-dropzone.tsx`, and new focused landing components under `apps/docs/app/components/landing/` or the closest existing docs-app component boundary.
- Affected styles: Tailwind class composition and existing global/theme tokens only; no static HTML page and no new styling dependency.
- Affected verification: targeted Bun/Next checks plus named `agent-browser` desktop and mobile UI verification with services and sessions cleaned up before completion.
