## Purpose

Defines a small, safe catalog of reviewed OpenAPI examples that users can process through the same generated-document workflow as uploaded specifications.

## Requirements

### Requirement: The API exposes a fixed public demo catalog
The system SHALL expose exactly the approved `swagger-petstore`, `atlas-projects`, `ksa-stream`, `ksa-tawakkalna`, `ksa-rcrc`, `ksa-saso`, `ksa-venture-insights`, `ksa-brx`, `ksa-uqu`, `ksa-shaqra`, `ksa-geidea`, `ksa-tamara`, `ksa-tap-payments`, `ksa-paytabs`, `ksa-moyasar`, `ksa-hyperpay`, and `ksa-myfatoorah` entries in deterministic order. Each public entry MUST contain a stable lowercase slug, non-empty title and description, app-local logo URL, HTTPS attribution URL, explicit format, actual OpenAPI version, and a non-empty normalized, de-duplicated, stably ordered tag list.

#### Scenario: Client lists approved demos
- **WHEN** a client requests `GET /docs/demos`
- **THEN** it receives the approved public entries in stable order with their presentation metadata

#### Scenario: Catalog response hides processing internals
- **WHEN** a client inspects a catalog response
- **THEN** no filesystem path, fixture filename, source body, access token, or other private processing field is present

### Requirement: Demo processing accepts only a stable catalog ID
The system SHALL accept a `demoId` through `POST /docs/demos/process`, resolve it by exact catalog lookup, read the associated reviewed local fixture, and process it through the same validation, generation, persistence, and success-response behavior used for uploads. Request-controlled URLs or path segments MUST NOT be accepted or fetched.

#### Scenario: OpenAPI 3.0 demo processes successfully
- **WHEN** a client processes `swagger-petstore`
- **THEN** the local OpenAPI 3.0.2 JSON fixture is processed and the client receives a generated workspace plus its private remembered reference

#### Scenario: OpenAPI 3.1 demo processes successfully
- **WHEN** a client processes `atlas-projects`
- **THEN** the local OpenAPI 3.1.0 YAML fixture is processed and the client receives the same success shape and persistence behavior as an equivalent upload

#### Scenario: KSA OpenAPI 3 demo processes successfully
- **WHEN** a client processes an approved `ksa-*` demo
- **THEN** its reviewed local OpenAPI 3.x fixture from the KSA services PDF is processed and the client receives the same success shape and persistence behavior as an equivalent upload

#### Scenario: Payment appendix demo processes successfully
- **WHEN** a client processes an approved payment provider demo from the pasted payment appendix
- **THEN** its reviewed local OpenAPI 3.x fixture is processed and the client receives the same success shape and persistence behavior as an equivalent upload

#### Scenario: Attribution URL is not a processing source
- **WHEN** a known demo is processed
- **THEN** the system reads the reviewed local snapshot and makes no backend request to the public `sourceUrl`

### Requirement: Demo processing failures are typed and safe
An unknown demo ID SHALL return a blocking `demo_not_found` issue. An approved fixture that cannot be read SHALL return a blocking `demo_unavailable` issue. Existing validation, generation, and persistence failures SHALL retain their established typed issue behavior, and no failure response may disclose an absolute path or raw exception.

#### Scenario: Unknown ID is rejected
- **WHEN** a client submits a demo ID that is not in the catalog
- **THEN** processing returns `demo_not_found` without catalog internals or source disclosure

#### Scenario: Approved source is unavailable
- **WHEN** the fixture assigned to a known demo cannot be read
- **THEN** processing returns `demo_unavailable` without an absolute path or raw exception

### Requirement: Users can browse and process demos
The `/demos` page SHALL fetch the typed catalog and render a responsive card for each entry with its logo, title, description, format, OpenAPI version, tags, safe source link, and one clear process action. It MUST expose accessible loading, empty, processing, failure, retry, and success behavior.

#### Scenario: Catalog loads successfully
- **WHEN** the demo list request succeeds
- **THEN** the page displays the catalog cards with accessible labels and safe external attribution links

#### Scenario: Catalog load fails
- **WHEN** the demo list request fails
- **THEN** the page presents an accessible retry state and does not invent or display fake cached entries

#### Scenario: Duplicate processing is prevented
- **WHEN** a demo-processing request is active
- **THEN** duplicate processing for the active card is disabled until the request settles

#### Scenario: Successful demo opens the generated workspace
- **WHEN** demo processing succeeds
- **THEN** the client applies the returned generated session, remembers its private reference, and navigates to the existing saved generated-document experience
