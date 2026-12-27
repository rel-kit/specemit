# cloud-feature-flags Specification

## Purpose

Lets the hosted upload flow, hosted viewer and background worker be switched off for the CLI-first product and switched back on later without code changes.

## Requirements

### Requirement: Three cloud features are flag-controlled and off by default

The product site SHALL treat the hosted upload flow, the hosted viewer and the background worker as three independently flagged features. Each SHALL be off unless its flag is explicitly enabled in the environment.

#### Scenario: Default deployment

- **WHEN** the site starts with no cloud feature flag set
- **THEN** the upload flow, the hosted viewer and the background worker are all disabled

#### Scenario: One feature enabled

- **WHEN** only the hosted viewer flag is enabled
- **THEN** the hosted viewer pages respond and the upload flow and worker remain disabled

### Requirement: Disabled upload flow is not reachable

When the upload flow is disabled, the site SHALL NOT render the upload drop area, upload calls-to-action or navigation links to it, and the upload, generation and demo-processing endpoints SHALL respond with 404.

#### Scenario: Landing page without upload

- **WHEN** the landing page is loaded with the upload flag off
- **THEN** no upload drop area, upload link or "create by uploading" control is present in the page

#### Scenario: Upload endpoint is closed

- **WHEN** an upload submission request is sent with the upload flag off
- **THEN** the response status is 404 and no job or project is created

### Requirement: Disabled viewer is not reachable

When the hosted viewer is disabled, the generated-docs, saved-document, project, artifact and operator pages and the hosted Scalar and hosted MCP endpoints SHALL respond with 404, and no page SHALL link to them.

#### Scenario: Project page is closed

- **WHEN** a project URL is requested with the viewer flag off
- **THEN** the response status is 404

#### Scenario: No dead links

- **WHEN** every link on the landing page and product documentation pages is collected with all cloud flags off
- **THEN** none points to an upload, viewer, project, artifact or operator route

### Requirement: Disabled worker does not run

When the worker is disabled, starting the development services SHALL NOT start the background worker, and the worker process SHALL exit without polling storage if started directly.

#### Scenario: Dev services without the worker

- **WHEN** the development services are started with the worker flag off
- **THEN** only the web application is running

#### Scenario: Worker started directly

- **WHEN** the worker entry point is run with the worker flag off
- **THEN** it logs that the worker is disabled and exits with code 0 without reading any queue

### Requirement: Enabling the flags restores existing behaviour

With all three flags enabled, the upload flow, hosted viewer, editing, sharing, publishing and worker SHALL behave as they did before this change.

#### Scenario: Cloud browser verification still passes

- **WHEN** the existing browser verification of the cloud flow is run with all three flags enabled
- **THEN** it passes without changes to its assertions about cloud behaviour

### Requirement: Flags are documented in one place

Every cloud feature flag SHALL be listed with its name, default and effect in an example environment file at the repository root.

#### Scenario: Example environment file

- **WHEN** the example environment file is read
- **THEN** it names the upload, viewer and worker flags with default-off values and a one-line effect each
