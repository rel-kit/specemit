# Spec Delta

## MODIFIED Requirements

### Requirement: Persisted and temporary identifiers follow the clean break

First-party temporary-directory prefixes and any persisted identifiers SHALL use Specemit identifiers. The system MUST NOT read, copy, or migrate data identified only by the previous names.

#### Scenario: Temporary directories use the new identity

- **WHEN** a first-party tool or test creates a temporary directory
- **THEN** its prefix uses a `specemit` identifier and not a previous brand name

#### Scenario: New browser reference is remembered

- **WHEN** a visitor uses the landing page
- **THEN** the site writes no remembered-docs cookie under either the `specemit_remembered_docs` name or a previous name, because hosted documents no longer exist

#### Scenario: Default local storage starts under the new identity

- **WHEN** the site is built or served
- **THEN** it creates no local documentation storage directory and reads nothing from the previous default directory

### Requirement: Current discovery surfaces reflect the Specemit experience

The landing page SHALL present Specemit as a command-line tool with a complete full-page design from header through footer: a hero with a copyable install-and-generate command, one entry per output (SDK, docs, Scalar, Postman, MCP) showing its command, a generate-preview-own workflow, previews of the generated output as screenshots and a short video, and a link to the developer guide. It SHALL keep the established visual system. It MUST NOT offer an upload entry point, curated demo entry point, remembered-docs area or links to hosted documentation pages.

#### Scenario: Landing page presents the CLI

- **WHEN** the landing page is viewed
- **THEN** the hero shows a copyable command that installs and runs `specemit`, and each of the five outputs is shown with the command that generates it
- **AND** the page links to the developer guide when a guide URL is configured
- **AND** no upload drop area, upload call-to-action, demo entry point, remembered-docs area or link to a removed hosted page is present

#### Scenario: Commands can be copied

- **WHEN** a user activates the copy control beside a command by pointer or keyboard
- **THEN** the exact command text is placed on the clipboard and the control confirms it to sighted and screen-reader users

#### Scenario: Landing page matches the approved visual direction

- **WHEN** the landing page is viewed at supported desktop and mobile widths
- **THEN** it renders as a narrow centered product page with a sticky header, subtle full-page grid background, crisp border dividers, high-contrast black and Specemit-accent emphasis, dense technical content sections, a terminal or code-style hero companion, and numbered section markers
- **AND** it does not render as static copied HTML outside the React application

#### Scenario: Landing page remains usable at desktop and mobile sizes

- **WHEN** the landing page is viewed at supported desktop and mobile widths
- **THEN** Specemit branding and the static grid background render without motion, clipping, horizontal overflow, reduced text readability, overlapping controls, or obscured focus indicators
- **AND** command blocks scroll or wrap within their container instead of widening the page

#### Scenario: Output previews are shown

- **WHEN** the landing page is viewed
- **THEN** it shows screenshots of the generated docs preview and a short video with a poster image, each with alternative text, and the video does not autoplay with sound

#### Scenario: Users can discover both generation entry points

- **WHEN** a user reads current navigation or product documentation
- **THEN** they can reach the command that runs the CLI and the developer guide, and no link leads to an upload workflow, `/demos` or any other removed hosted page
