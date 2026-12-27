## 1. Current-State Baseline

- [x] 1.1 Capture the current root landing page structure, content inventory, upload states, remembered-docs area, footer links, and responsive behavior.
- [x] 1.2 Review the provided Firecrawl PDF Inspector page and screenshot for header, hero, grid, package strip, section marker, drop-area, timeline, content-section, and footer details.
- [x] 1.3 Confirm the implementation files to touch and leave upload generation, demo processing, API routes, and generated-docs pages unchanged unless compilation requires a narrow fix.

## 2. Landing Component Structure

- [x] 2.1 Create focused typed landing components under `apps/docs/app/components/landing/` for shell, header, hero, package/demo strip, section marker, workflow timeline, capabilities, remembered docs, comparison, FAQ, and footer.
- [x] 2.2 Move static landing content into typed local constants or `satisfies` declarations close to the components that render it.
- [x] 2.3 Replace `ProductionLanding` internals with the new component composition while preserving its existing props and injected `uploadSlot` / `rememberedDocsSlot` behavior.

## 3. Reference-Aligned Visual Redesign

- [x] 3.1 Apply the full-page centered shell, subtle grid background, crisp border dividers, neutral white/off-white surfaces, black controls, and Specemit orange accent treatment.
- [x] 3.2 Redesign the hero to preserve Specemit copy while matching the reference proportions, large headline treatment, compact badges, CTA row, and terminal/code-style companion panel.
- [x] 3.3 Redesign the package/demo strip, workflow stepper timeline, capabilities, comparison, FAQ, remembered-docs, and footer sections so the page reads consistently from header through footer.
- [x] 3.4 Add only useful comments for non-obvious layout helpers or section boundaries; avoid comments that restate JSX.

## 4. Upload Drop Area

- [x] 4.1 Restyle `UploadDropzone` to match the reference-inspired drop area without changing accepted file types, validation behavior, busy states, or callbacks.
- [x] 4.2 Verify idle, drag-over, busy, success, warning, and blocking-error states remain visually distinct and accessible.

## 5. Automated Verification

- [x] 5.1 Run the targeted docs typecheck/lint command.
- [x] 5.2 Run the targeted docs production build or the closest working repo build command.
- [x] 5.3 Run any existing landing/upload tests affected by the change; add the smallest regression check only if the component split introduces non-trivial logic.

## 6. Agent-Browser Verification

- [x] 6.1 Start the docs service on port `3001` with a recorded process handle.
- [x] 6.2 Use a named `agent-browser` session to inspect the root page at desktop size matching the provided screenshot aspect and verify header-to-footer visual parity, no overlaps, no horizontal overflow, no page errors, and no console/network regressions.
- [x] 6.3 Use the same named `agent-browser` session to inspect the root page at mobile size and verify responsive layout, readable text, reachable navigation/actions, visible focus indicators, and no horizontal overflow.
- [x] 6.4 Use `agent-browser` to upload a known OpenAPI fixture through the restyled drop area and confirm navigation or upload result behavior still works.
- [x] 6.5 Capture compact verification evidence for screenshots/snapshots, visual comparison notes, console/page/network health, and upload behavior.

## 7. Cleanup And Archive Readiness

- [x] 7.1 Close the named `agent-browser` session.
- [x] 7.2 Stop every service/background process started for verification.
- [x] 7.3 Run the existing port-cleanup check and record that ports are free.
- [x] 7.4 Run `openspec validate --change enhance-landing-page-design --strict`.
- [x] 7.5 Record final verification evidence in the change progress artifacts before archive.
