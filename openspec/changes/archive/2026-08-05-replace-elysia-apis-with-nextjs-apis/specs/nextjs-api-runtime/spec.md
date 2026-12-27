## Purpose

Defines the single Next.js-owned API runtime for Specemit so product pages and server APIs run from one application without a separate Elysia service or shared contract workspace.

## ADDED Requirements

### Requirement: Product APIs run from the Next.js application
The system SHALL serve retained product API behavior from the `apps/docs` Next.js application. The standalone Elysia API service MUST NOT be required for local development, tests, or production use of the docs/upload/demo product surface.

#### Scenario: Docs app serves API routes without Elysia
- **WHEN** the Next.js docs application is running by itself
- **THEN** clients can call retained product API routes successfully without starting a second API process

#### Scenario: Workspace has no Elysia API app
- **WHEN** active first-party workspaces and dependencies are inspected
- **THEN** no active workspace depends on `elysia` or starts `apps/api`

### Requirement: Retained routes preserve response behavior
The system SHALL preserve request validation, response shapes, status codes, generated artifact semantics, persistence behavior, and safe error reporting for retained API routes: `GET /docs/demos`, `POST /docs/demos/process`, `POST /sdk/generate`, `POST /format-schema`, and the upload-docs saved-document operations exposed through the docs RPC boundary.

#### Scenario: Demo catalog route is preserved
- **WHEN** a client requests `GET /docs/demos`
- **THEN** it receives the same approved demo catalog shape and ordering as before the runtime migration

#### Scenario: Demo processing route is preserved
- **WHEN** a client posts a valid approved demo ID to `POST /docs/demos/process`
- **THEN** it receives the same generated workspace, OpenAPI reference, and remembered-reference behavior as before the runtime migration

#### Scenario: Upload and saved-document operations are preserved
- **WHEN** a client uses the upload-docs, open-saved, or delete-saved docs operation
- **THEN** successful and failed responses keep the existing typed success, issue, and recovery semantics

#### Scenario: SDK generation route is preserved
- **WHEN** a client posts a valid SDK generation request to `POST /sdk/generate`
- **THEN** the response keeps the existing generated file list, operation metadata, counts, output path semantics, and issue behavior

#### Scenario: Schema formatting route is preserved
- **WHEN** a client posts a valid JSON Schema to `POST /format-schema`
- **THEN** the response contains TypeScript and Zod output equivalent to the previous route

### Requirement: Internal Elysia exploration routes are removed
The system SHALL remove the Elysia-only `GET /` and `GET /ex` exploration routes instead of recreating them in the Next.js app. The Next.js product homepage MUST remain the owner of `GET /`.

#### Scenario: Product homepage remains at root
- **WHEN** a browser requests `GET /`
- **THEN** it receives the existing Next.js product page rather than an SDK generation JSON response

#### Scenario: Example generation route is not exposed
- **WHEN** a client requests the old `GET /ex` route
- **THEN** the system does not expose the old example-generation endpoint

### Requirement: API contracts are local to the Next.js boundary
The system SHALL keep retained API input validation and response typing available to the app and tests without requiring a separate `@specemit/contracts` package. Contract documentation or schema generation that remains useful MUST be produced from the relocated Next.js-owned schemas.

#### Scenario: Active code imports no contract package
- **WHEN** active source, tests, package manifests, and Next.js config are inspected
- **THEN** they do not import or depend on `@specemit/contracts`

#### Scenario: Invalid API input remains rejected
- **WHEN** a retained API route receives invalid input
- **THEN** it returns the same typed validation or generation failure class as before the package removal

### Requirement: Browser clients default to same-origin APIs
The browser-facing docs client SHALL call the Next.js API routes on the current origin by default. A separate public API service URL MUST NOT be required for the normal docs app workflow.

#### Scenario: Upload workflow uses same origin by default
- **WHEN** the docs upload or demo workflow runs without a configured external API URL
- **THEN** requests target the current Next.js origin and complete through the retained API routes

#### Scenario: Cross-origin API configuration is not required
- **WHEN** local development starts the docs app
- **THEN** no CORS-only API service configuration is required for the normal workflow
