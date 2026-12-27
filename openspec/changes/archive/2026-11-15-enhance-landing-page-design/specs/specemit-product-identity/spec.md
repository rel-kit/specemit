## MODIFIED Requirements

### Requirement: Current discovery surfaces reflect the Specemit experience
The landing page SHALL present Specemit with a complete, reference-aligned full-page design from header through footer. The page SHALL preserve the current Specemit content, upload entry point, curated demo entry point, Docs/Code/read-only API Reference messaging, AI-readable docs messaging, same-browser remembered-docs behavior, clean-break messaging for previous browser references, package-publishing-soon messaging, and MCP-server-soon messaging. Visual changes SHALL be limited to layout, backgrounds, spacing, colors, section treatments, the upload drop area, and the numbered workflow/timeline presentation.

#### Scenario: Landing page matches the approved visual direction
- **WHEN** the landing page is viewed at supported desktop and mobile widths
- **THEN** it renders as a narrow centered product page with a sticky header, subtle full-page grid background, crisp border dividers, high-contrast black and Specemit-accent emphasis, dense technical content sections, a terminal or code-style hero companion, and numbered section markers
- **AND** it does not render as static copied HTML outside the React application

#### Scenario: Landing page remains usable at desktop and mobile sizes
- **WHEN** the landing page is viewed at supported desktop and mobile widths
- **THEN** Specemit branding and the static grid background render without motion, clipping, horizontal overflow, reduced text readability, overlapping controls, or obscured focus indicators
- **AND** the upload drop area remains keyboard-accessible, screen-reader-labeled, and visually distinct for idle, drag, busy, success, warning, and blocking-error states

#### Scenario: Users can discover both generation entry points
- **WHEN** a user reads current navigation or product documentation
- **THEN** they can reach the upload workflow and `/demos` and can distinguish the Docs, Code, and read-only API Reference views
