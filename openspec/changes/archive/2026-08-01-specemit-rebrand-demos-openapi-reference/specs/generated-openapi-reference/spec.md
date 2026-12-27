## Purpose

Defines a source-faithful, read-only API Reference view shared by uploaded, curated-demo, and authorized reopened generated-document sessions.

## ADDED Requirements

### Requirement: Successful generation returns a shared OpenAPI reference payload
Every successful upload or curated-demo generation response SHALL include `openApiReference.bundled` as an object representing the exact parsed document that passed the existing version, reference, and operation validation. Failure variants MUST NOT include the field.

#### Scenario: Accepted upload includes reference data
- **WHEN** a valid OpenAPI 3.0 or 3.1 source is uploaded successfully
- **THEN** its success response includes `openApiReference.bundled` alongside the existing generated docs, code, and saved reference

#### Scenario: Demo success uses the same response contract
- **WHEN** an approved demo processes successfully
- **THEN** its response contains the same OpenAPI reference payload shape as a successful upload

#### Scenario: Failed generation does not claim a reference
- **WHEN** source validation or generation returns a failure variant
- **THEN** `openApiReference` is absent

### Requirement: Reference payload preserves accepted OpenAPI semantics
The reference payload SHALL preserve paths, operations, parameters, request bodies, responses, examples, security declarations, schemas, media types, and internal `$ref` objects from the accepted document. Existing limits and rejection of external references MUST remain unchanged.

#### Scenario: OpenAPI 3.0 document remains source-faithful
- **WHEN** the approved Petstore 3.0.2 JSON fixture is accepted
- **THEN** representative operations, parameters, bodies, responses, schemas, authentication metadata, examples, media types, and internal references remain available in the payload

#### Scenario: Equivalent OpenAPI 3.1 JSON and YAML sources remain equivalent
- **WHEN** the approved Atlas 3.1.0 JSON upload and YAML demo are accepted
- **THEN** their accepted-document summaries and reference operation coverage are equivalent without requiring byte-identical original source

### Requirement: Authorized reopen reconstructs reference data from stored source
After the existing private-reference authorization succeeds, reopening a saved document SHALL reconstruct `openApiReference` from its separately stored original source. The system MUST NOT persist a second copy of the bundled reference document.

#### Scenario: Authorized saved document reopens with reference data
- **WHEN** a client reopens a saved JSON or YAML document with its valid private reference
- **THEN** the success response contains reference data equivalent to the original accepted document

#### Scenario: Unauthorized reopen reveals no source-derived reference
- **WHEN** saved-document authorization fails
- **THEN** no OpenAPI reference payload or stored source content is returned

#### Scenario: Stored source is no longer compatible
- **WHEN** an authorized stored source cannot produce a valid reference payload
- **THEN** the request returns the existing incompatible or corrupted saved-document recovery result instead of crashing

### Requirement: Generated workspace provides an API Reference view
The generated workspace SHALL provide an **API Reference** tab beside the existing **Docs** and **Code** tabs. It SHALL render the accepted document as one independently scrollable reference surface while preserving the existing sidebar, download action, Docs view, and Code view.

#### Scenario: User opens API Reference
- **WHEN** a current generated session includes reference data and the user selects **API Reference**
- **THEN** the workspace renders the document reference without horizontal page overflow or loss of Docs and Code functionality

#### Scenario: New session resets the selected view
- **WHEN** a new upload or demo session replaces the current session
- **THEN** the generated workspace selects Docs, consistent with the existing session-reset behavior

#### Scenario: Legacy session lacks reference data
- **WHEN** an older or incompatible client session has no reference payload
- **THEN** the reference pane shows a clear unavailable state while Docs and Code remain usable

#### Scenario: Reference rendering fails locally
- **WHEN** the reference renderer fails for an otherwise usable session
- **THEN** the failure is contained to the reference pane and Docs and Code remain usable

### Requirement: API Reference is strictly read-only
The API Reference SHALL NOT expose request sending, try-it controls, proxy routing, credential entry or forwarding, or authentication execution. No client or server proxy endpoint may be added for the reference view.

#### Scenario: User inspects an operation
- **WHEN** a user views an operation in API Reference
- **THEN** documentation for the operation is available but no send, try, proxy, or credential action is rendered

#### Scenario: Reference view causes no outbound API execution
- **WHEN** a user navigates and interacts with API Reference
- **THEN** the application makes no request to an operation server described by the OpenAPI document
