## Context

See `proposal.md` for motivation. The current root page keeps upload/session behavior in `apps/docs/app/page.tsx` and renders the full marketing surface through `apps/docs/app/upload-demo/production-landing.tsx`. The landing component already contains all current content, but it is a large single file and only loosely resembles the requested Firecrawl PDF Inspector reference.

The visual reference uses a centered bordered shell, sticky header, quiet grid background, strong black/orange accenting, dense technical sections, a terminal-style hero companion, card-like package strips, and numbered section markers from hero-adjacent content through footer.

## Goals / Non-Goals

**Goals:**

- Preserve current Specemit content and upload behavior while replacing the full-page visual treatment.
- Split the landing presentation into typed, focused React components.
- Keep the implementation in existing React, Tailwind, shadcn-compatible `@specemit/ui`, and Lucide patterns.
- Verify the completed UI with automated checks and `agent-browser` at desktop and mobile sizes before archive.

**Non-Goals:**

- No copied static HTML from the reference site.
- No new design dependency, screenshot-testing framework, CMS/data layer, or animation system.
- No changes to upload generation, remembered-docs persistence, demo processing, SDK generation, API routes, or generated-docs pages unless a compile issue proves the landing integration requires it.

## Decisions

1. Keep `HomePage` as the client state boundary.
   - `apps/docs/app/page.tsx` continues to own router navigation, upload session state, remembered-docs state, and the injected `uploadSlot` / `rememberedDocsSlot`.
   - Alternative considered: move upload state into the landing component. Rejected because it mixes visual restructuring with behavior that already works.

2. Move landing presentation into `apps/docs/app/components/landing/`.
   - Use focused components such as `landing-header`, `landing-hero`, `landing-package-strip`, `landing-section-marker`, `landing-workflow`, `landing-capabilities`, `landing-remembered-docs`, `landing-comparison`, `landing-faq`, and `landing-footer`.
   - Keep shared visual helpers small: `LandingShell`, `SectionMarker`, and a terminal/code panel helper if they remove repeated markup.
   - Alternative considered: keep everything in `production-landing.tsx`. Rejected because the requested page-level redesign would make the existing large file harder to review.

3. Keep content in typed local constants.
   - Section data remains close to the landing components and uses explicit TypeScript types or `satisfies` declarations.
   - Comments are limited to section boundary notes or non-obvious layout helpers; routine prop declarations stay self-explanatory.
   - Alternative considered: external JSON/config. Rejected because the content is static product copy and does not need a new data path.

4. Match the reference visual system through reusable Tailwind primitives.
   - Use a full-page off-white/grid background, a centered `max-w-[1110px]` bordered shell, crisp `border-neutral-200` separators, compact uppercase mono markers, Specemit orange accents, black buttons, white section panels, and a dark terminal-style hero panel.
   - Use the existing upload component but restyle its container/drop area to fit the reference: compact header, dashed or solid technical drop zone, clear file input action, and distinct status/issue states.
   - Pixel matching means layout rhythm, proportions, grid, borders, colors, and section composition match the reference while retaining Specemit text and product-specific controls.

5. Verify visually with the app running, then clean up.
   - Run targeted checks: docs typecheck/lint/build or the closest working Bun scripts.
   - Start `@specemit/docs` on port `3001`, use a named `agent-browser` session, capture desktop and mobile snapshots/screenshots, inspect console/page errors, verify no horizontal overflow or overlaps, exercise the upload drop area with an OpenAPI fixture, then close the browser session.
   - Stop any started service and run the existing port cleanup check before marking archive-ready.

## Risks / Trade-offs

- Reference mismatch because Specemit content differs from PDF Inspector content -> compare the final screenshots against the provided reference for structure, spacing, color, and section rhythm rather than literal text parity.
- Large visual diff hiding behavior regressions -> keep upload/session code unchanged and verify the real upload path with a fixture.
- Component split causing churn -> move only landing presentation, not API or generated-docs behavior.
- Tailwind-only styling becoming repetitive -> allow one or two tiny shared layout helpers, add more only if duplicated markup becomes harder to read.

## Migration Plan

1. Create the landing component folder and move presentation-only sections into typed components.
2. Replace `ProductionLanding` internals with the new shell/section composition while preserving its public props.
3. Restyle `UploadDropzone` only as needed for the new drop-area design and state visibility.
4. Run typecheck/lint/build, `agent-browser` desktop/mobile visual verification, upload interaction verification, console/network checks, service cleanup, and port cleanup.
5. Archive only after verification evidence is recorded in the change progress artifacts.
