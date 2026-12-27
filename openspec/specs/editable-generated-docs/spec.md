# editable-generated-docs Specification

## Purpose
Defines durable no-account documentation projects whose generated Markdown can be edited visually, attributed by source, safely reconciled with replacement OpenAPI uploads, and reopened from the browser that owns the edit capability.

## Requirements

### Requirement: Generated documents become durable projects

The system SHALL create a stable project for a successful new upload instead of treating the result as an expiring generated snapshot. A project MUST retain its current source, generated documentation baseline, user overrides, resolved documentation, generated artifacts, and monotonically increasing revision until an authorized holder deletes it; it MUST NOT expire solely because time has passed.

#### Scenario: First upload creates a project

- **WHEN** a valid OpenAPI document completes generation outside an existing project
- **THEN** the response identifies a durable project and its first revision
- **AND** the resolved generated documentation can be reopened after the browser session ends

#### Scenario: Multiple projects are remembered

- **WHEN** the same browser creates or opens more than one project
- **THEN** each project appears independently in the browser's recent-project list
- **AND** opening one project does not replace or mutate another project

#### Scenario: Browser storage is cleared

- **WHEN** a user clears the browser storage containing recent-project references and edit capabilities
- **THEN** the product no longer claims it can recover edit access for those projects
- **AND** clearing browser storage does not delete the cloud project itself

#### Scenario: Project is explicitly deleted

- **WHEN** a holder confirms project deletion with a valid edit capability
- **THEN** the project and its stored revisions become unavailable for viewing or editing
- **AND** its local recent-project entry is removed

### Requirement: No-account access separates viewing from editing

The system SHALL use separate unguessable project and edit capabilities without requiring a user account. Anyone holding a project view URL SHALL be able to read the resolved documentation, while every create-revision, merge, or delete mutation MUST require the edit capability. The server MUST NOT store the plaintext edit capability or return it from a read response.

#### Scenario: Public link opens resolved docs

- **WHEN** a visitor opens a valid project URL without an edit capability
- **THEN** the visitor can read the project's current resolved documentation
- **AND** edit, replacement-upload, merge, delete, original-source, and private generated-code actions are unavailable

#### Scenario: Owning browser enables inline owner tools

- **WHEN** the browser has the matching edit capability for the opened project
- **THEN** the same project page enables its owner actions without a login flow

#### Scenario: Mutation has no valid capability

- **WHEN** a project mutation is submitted without the matching edit capability
- **THEN** the mutation is rejected without changing project state
- **AND** the response reveals no stored source, private artifact, token digest, or edit capability

#### Scenario: Browser remembers access locally

- **WHEN** project creation or an explicit edit-capability import succeeds
- **THEN** the browser stores the project reference and edit capability locally
- **AND** the edit capability is not placed in a normal URL query or path where it can leak through logs or referrers

### Requirement: Project state is the canonical documentation source

The system SHALL treat the current project revision as the single source for hosted documentation. Each revision MUST distinguish the generated document-artifact baseline from sparse whole-document overrides keyed by artifact path. The complete edited Markdown/MDX bytes MUST be stored as the revision's content-addressed materialized artifacts, while revision JSON stores only override metadata and artifact references.

#### Scenario: Generated document has no override

- **WHEN** a Markdown or MDX artifact has no user override in the current revision
- **THEN** its resolved bytes equal the generated baseline artifact
- **AND** its displayed author is SDK with the generation time

#### Scenario: User saves a changed document

- **WHEN** an authorized user changes the selected generated Markdown/MDX document and saves successfully
- **THEN** the revision stores User override metadata for that artifact path
- **AND** the exact edited document body is written as an immutable content-addressed materialized artifact
- **AND** its displayed author is User with the override update time

#### Scenario: User restores SDK value

- **WHEN** an authorized user saves a document with its exact SDK baseline value
- **THEN** the redundant override is removed
- **AND** author and last-edited metadata return to the SDK generation values

#### Scenario: Page is materialized

- **WHEN** a project revision is committed
- **THEN** every hosted and downloadable Markdown or MDX documentation artifact is stored as an individual content-addressed object
- **AND** reopening the project returns the exact committed artifact bytes

### Requirement: Generated docs support full-document visual editing

The generated-docs page SHALL let an authorized owner edit the complete selected generated `.md` or `.mdx` document in one Tiptap surface. Headings, prose, lists, links, tables, examples, and fenced code in that document MAY be edited. The accepted OpenAPI source, JSON metadata artifacts, API Reference input, and generated SDK/code artifacts MUST remain read-only and MUST NOT be changed by a documentation save.

#### Scenario: Owner edits the selected document

- **WHEN** a server-authorized project holder activates Edit document on a rendered Markdown/MDX page
- **THEN** the complete rendered document body becomes one accessible Tiptap editor
- **AND** document-scoped Save and Cancel controls are available

#### Scenario: Owner formats document content

- **WHEN** the owner selects text or focuses a document block
- **THEN** an unbranded, borderless Notion-style canvas provides contextual text formatting and cursor-adjacent block insertion
- **AND** no Tiptap logo or product badge is shown

#### Scenario: Owner opens actions for a document block

- **WHEN** the owner hovers, keyboard-focuses, or touches a top-level document block
- **THEN** add and drag/options controls appear beside that exact block
- **AND** activating options targets that block for transformation, duplication, deletion, or drag reordering

#### Scenario: Owner saves a long document

- **WHEN** the complete document editor is open
- **THEN** the same Save and Cancel actions are available above and below the editing canvas
- **AND** both Save actions share the same dirty, saving, validation, and revision-safe behavior

#### Scenario: Visitor inspects document metadata

- **WHEN** any visitor inspects a documentation artifact
- **THEN** the UI identifies its SDK or User author and last-edited time
- **AND** a public visitor receives no editing affordance

#### Scenario: Editable document contains generated structures

- **WHEN** the selected document contains headings, tables, or fenced code
- **THEN** those rendered structures are part of the same visual editor
- **AND** saving changes only that documentation artifact, never the OpenAPI source or generated SDK/code

#### Scenario: User cancels an edit

- **WHEN** a holder cancels a document edit before saving
- **THEN** the page returns to the last saved resolved content without creating a revision

#### Scenario: Save fails

- **WHEN** a save cannot be validated or persisted
- **THEN** the UI keeps the unsaved draft available in the current session
- **AND** it does not display the draft as synced

### Requirement: Saves prevent lost updates

Every project mutation SHALL include the revision on which it was based. The system MUST atomically reject a mutation when the current project revision no longer matches that base and MUST NOT use last-writer-wins behavior for documentation edits.

#### Scenario: Save uses current revision

- **WHEN** a valid edit is saved against the current revision
- **THEN** one new revision is committed
- **AND** the response returns its new revision and saved-at state

#### Scenario: Stale tab tries to save

- **WHEN** another tab or client has already advanced the project revision
- **THEN** the stale save is rejected as a revision conflict
- **AND** the newer cloud revision remains unchanged
- **AND** the UI offers to reload and reapply the unsaved draft

#### Scenario: Browser reopens after save

- **WHEN** a successful save is followed by closing and reopening the browser
- **THEN** the latest committed revision is loaded from cloud storage
- **AND** the recent-project metadata is refreshed from that revision

### Requirement: Replacement uploads are staged before changing a project

Uploading a new OpenAPI version within a project SHALL validate and generate an incoming baseline without first changing the current revision. Invalid input or generation failure MUST leave the current source, docs, SDK artifacts, and public view unchanged.

#### Scenario: Replacement source is invalid

- **WHEN** an uploaded replacement fails existing file, OpenAPI, reference, operation, or generation validation
- **THEN** the system reports typed issues
- **AND** the current project revision is unchanged

#### Scenario: Valid replacement starts reconciliation

- **WHEN** a replacement OpenAPI document validates and generates successfully
- **THEN** the system compares the incoming baseline with the project's prior generated baseline and current resolved content
- **AND** it reports automatic changes and any conflicts before replacing the current revision

#### Scenario: Conflict-free replacement awaits review

- **WHEN** a valid replacement has no unresolved conflicts
- **THEN** the automatically reconciled result is staged without advancing the public revision
- **AND** the owner must explicitly Apply or Discard it

### Requirement: Reconciliation uses document-artifact three-way merge rules

The reconciliation engine SHALL compare documentation artifacts by exact path using the previous generated body, current committed materialized body, and incoming generated body. Only a path with a User override MAY conflict. Source, JSON metadata, SDK, and code changes MUST merge directly from incoming generation.

#### Scenario: Only incoming document changed

- **WHEN** the current document still equals its previous generated artifact and the incoming artifact differs
- **THEN** the incoming document is accepted automatically with SDK authorship

#### Scenario: Only user document changed

- **WHEN** the current document differs from its previous generated artifact and the incoming artifact still equals that previous artifact
- **THEN** the current user document is preserved automatically with User authorship

#### Scenario: Both sides have the same value

- **WHEN** the current and incoming document bodies are equal
- **THEN** the document is accepted without a conflict
- **AND** existing User authorship is retained when the matching value came from a saved override

#### Scenario: Both sides changed differently

- **WHEN** current and incoming document bodies both differ from the previous generated body and from each other
- **THEN** the document path is reported as a conflict

#### Scenario: Incoming document is new

- **WHEN** the incoming generation contains a new document path
- **THEN** it is added automatically with SDK authorship

#### Scenario: Unedited generated document is removed

- **WHEN** a document path is absent from incoming generation and its current body has no User override
- **THEN** it is removed automatically

#### Scenario: User-overridden document is removed upstream

- **WHEN** a document path is absent from incoming generation but its current body has a User override
- **THEN** deletion versus preservation as a labelled retained note is reported as a conflict
- **AND** keeping the note never restores the deleted OpenAPI operation or generated SDK/code

#### Scenario: Document path changed

- **WHEN** incoming generation changes a documentation artifact path
- **THEN** review shows one deletion and one addition
- **AND** the system does not guess a rename

### Requirement: Every replacement is reviewed as a complete file diff

Every valid replacement SHALL present the current and staged raw OpenAPI source plus every generated documentation/code artifact through a maintained diff renderer. Desktop SHALL default to current/staged split columns and narrow screens SHALL use a readable unified layout. The existing project revision MUST remain public until Apply succeeds.

#### Scenario: Owner selects a changed file

- **WHEN** the owner selects a source or generated artifact in the review navigator
- **THEN** the system loads that current/staged file pair and displays line numbers, additions, deletions, intraline changes, and collapsed unchanged context
- **AND** path changes appear as a deletion plus an addition without heuristic rename detection

#### Scenario: Pending update blocks another mutation

- **WHEN** a project already has a pending update
- **THEN** document saves and another replacement upload are rejected with a typed pending-update failure
- **AND** the owner may resume, Apply, or Discard the pending update after reload

#### Scenario: User reviews one conflict

- **WHEN** a conflict is opened
- **THEN** the workspace shows the current User document in one column and incoming SDK document in the other
- **AND** changed content is visibly distinguished
- **AND** the resolution controls are attached to the corresponding document diff annotation

#### Scenario: User chooses current

- **WHEN** a user selects Keep current for a conflict
- **THEN** the existing value and its authorship are carried into the proposed revision

#### Scenario: User chooses incoming

- **WHEN** a user selects Use incoming for a conflict
- **THEN** the incoming value is selected with SDK authorship

#### Scenario: Staged side reflects current choices

- **WHEN** the user changes one or more conflict resolutions
- **THEN** the staged side previews the automatic decisions plus those selected resolutions
- **AND** unresolved spans temporarily show incoming content while remaining visibly unresolved

#### Scenario: User creates a custom resolution

- **WHEN** a user selects Custom edit
- **THEN** an in-place visual editor can produce the resolved value
- **AND** the proposed value is marked User

#### Scenario: User resolves all conflicts from incoming

- **WHEN** a user confirms Use incoming for all conflicts
- **THEN** every unresolved conflict selects its incoming value
- **AND** already automatic non-conflicting results remain unchanged

#### Scenario: User resolves all conflicts from current

- **WHEN** a user confirms Keep current for all conflicts
- **THEN** every unresolved conflict selects its current value
- **AND** already automatic non-conflicting results remain unchanged

#### Scenario: User leaves and returns during resolution

- **WHEN** a pending update has been staged and the owning browser later reopens the project
- **THEN** the unresolved update can be resumed while its base revision is still current
- **AND** the public project continues to show only the last committed revision

### Requirement: Resolved replacement commits atomically

The system SHALL finalize a replacement only after every conflict has a valid resolution and the project's head still equals the pending update's base revision. The new source, generated baseline, user overrides, resolved docs, SDK artifacts, navigation, and revision metadata MUST become visible together or not at all.

#### Scenario: All conflicts are resolved

- **WHEN** the user submits a complete valid resolution set against the current base revision
- **THEN** one new project revision becomes the head
- **AND** the public docs and owning workspace load that complete revision

#### Scenario: Some conflicts remain

- **WHEN** the user tries to submit with unresolved conflicts
- **THEN** submission is blocked and the current project revision is unchanged

#### Scenario: Project changed during resolution

- **WHEN** the project head advances after a pending update is created but before it is submitted
- **THEN** finalization is rejected as stale
- **AND** neither the newer head nor the staged choices are silently overwritten

#### Scenario: Commit storage fails

- **WHEN** any required write for the proposed revision fails
- **THEN** the prior head remains the authoritative project revision
- **AND** the UI reports that synchronization did not complete

#### Scenario: Owner discards a pending update

- **WHEN** the owner discards a pending update against its current base revision
- **THEN** the pending pointer is cleared without advancing the revision
- **AND** the published source, documentation, and SDK artifacts remain unchanged

### Requirement: Stored artifact bodies are independent objects

The system SHALL store the accepted OpenAPI source and every Markdown, MDX, code, or generated artifact as an individual immutable content-addressed object. Revision, generation, and pending-update JSON MUST contain validated metadata and object references rather than embedded artifact content.

#### Scenario: Generated revision is persisted

- **WHEN** a generation or revision is written
- **THEN** each artifact body is stored under a project-scoped SHA-256 key
- **AND** reopening resolves the metadata references to the same bytes

#### Scenario: Staged update is discarded

- **WHEN** a pending update is discarded or becomes unreachable
- **THEN** cleanup may delete only source/artifact objects not referenced by a live head, revision, generation, or pending update

### Requirement: Generator compatibility is preserved

The SDK generator SHALL expose stable semantic documentation identities and deterministic materialization needed by project reconciliation while preserving existing generated SDK behavior. With no user overrides, generated documentation paths and bytes MUST remain compatible with the existing fixture-backed baseline.

#### Scenario: Project has no overrides

- **WHEN** a fixture is generated into a project without user changes
- **THEN** its documentation artifacts match the generator's direct artifacts for the same configuration

#### Scenario: Documentation artifact override is applied

- **WHEN** a project commits a user-edited Markdown/MDX artifact
- **THEN** only that resolved documentation artifact and its derived metadata change
- **AND** generated SDK source remains determined by the accepted OpenAPI input and generator configuration

#### Scenario: Future converter consumes the project

- **WHEN** a later Specemit SDK, Postman, or MCP feature needs project content
- **THEN** it can consume the versioned project contract without becoming another direct writer to storage
- **AND** this capability does not itself add those converters or SDK mutations

### Requirement: Stored and rendered content is safe at trust boundaries

The system SHALL validate project payloads, edit operations, merge resolutions, and stored revisions before use. User-authored content MUST be rendered through an allowlisted document schema; raw HTML, executable MDX, unsafe URL protocols, and arbitrary script execution MUST NOT be accepted or rendered.

#### Scenario: Unsafe rich content is submitted

- **WHEN** an edit or custom resolution includes unsupported executable markup or an unsafe link
- **THEN** the mutation is rejected or the unsupported value is removed according to the documented validation contract
- **AND** no script executes in the editor or viewer

#### Scenario: Oversized unauthenticated request is submitted

- **WHEN** a project upload or edit exceeds its declared size or operation limits
- **THEN** the request is rejected before storage mutation with a safe typed issue

#### Scenario: Stored revision is malformed

- **WHEN** a stored project revision fails schema or integrity validation
- **THEN** the system reports an unavailable or corrupted project state
- **AND** it does not partially render or overwrite that state

### Requirement: Legacy saved documents have a bounded transition

Existing expiring saved-document references SHALL remain reopenable and deletable under their current authorization and expiry behavior during one transition window. They MUST remain read-only, and a holder MAY explicitly copy a successfully reopened record into a new durable project; the system MUST NOT silently extend, bulk-migrate, or reinterpret legacy references.

#### Scenario: Existing reference is still valid

- **WHEN** a browser opens an unexpired legacy saved-document reference during the transition window
- **THEN** the existing read-only generated workspace remains available
- **AND** the holder can choose to create a new project from it

#### Scenario: Legacy record is copied

- **WHEN** a holder confirms conversion of a valid legacy record
- **THEN** a new project and edit capability are created from the accepted source and current generated content
- **AND** the legacy record remains governed by its original expiry and delete behavior

#### Scenario: Legacy reference expires

- **WHEN** an existing record reaches its current expiry without conversion
- **THEN** the existing expired-record recovery behavior remains unchanged
