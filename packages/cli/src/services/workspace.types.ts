/**
 * Contracts for the `Workspace` service: what it reports about the monorepo in
 * the working directory and the single-file edits it prepares. Folders are
 * relative to the monorepo root and `/`-separated, without a leading `./`.
 * Nothing here is written to disk until a prepared `FileEdit` is passed to
 * `WorkspaceShape.write`.
 */
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as Option from 'effect/Option'
import type * as Path from 'effect/Path'
import type { OutputWriteFailed } from '../errors'

/** Package managers whose workspaces are supported. */
export type PackageManagerName = 'pnpm' | 'npm' | 'yarn' | 'bun'

/** The package manager a repository uses. */
export type PackageManager = {
  /** Command name, which also names the manager in questions. */
  readonly name: PackageManagerName
  /** How one member depends on another: `*` for npm and Yarn 1, `workspace:*` for the rest. */
  readonly dependencyRange: '*' | 'workspace:*'
}

/** The groups of a `package.json` that can list a dependency, in the order they are searched. */
export type DependencyGroup =
  | 'dependencies'
  | 'devDependencies'
  | 'peerDependencies'
  | 'optionalDependencies'

/** The parts of a `package.json` the CLI reads; entries of another type are left out. */
export type PackageManifest = {
  /** Package name; none when missing or empty. */
  readonly name: Option.Option<string>
  /** Commands by script name. */
  readonly scripts: Readonly<Record<string, string>>
  /** Versions by package name, for each dependency group. */
  readonly groups: Readonly<
    Record<DependencyGroup, Readonly<Record<string, string>>>
  >
  /** Workspace patterns from `workspaces` or `workspaces.packages`; empty when neither is set. */
  readonly workspaces: ReadonlyArray<string>
  /** Whether the file has a `prettier` key. */
  readonly hasPrettierKey: boolean
}

/** A package that belongs to the workspace. */
export type WorkspaceMember = {
  /** Folder relative to the root, such as `apps/docs`. */
  readonly folder: string
  /** Package name. */
  readonly name: string
  /** `package.json` path relative to the root. */
  readonly packageJson: string
  /** What its `package.json` declares. */
  readonly manifest: PackageManifest
}

/** What the generated packages copy from the packages already in the repository. */
export type WorkspaceConventions = {
  /** Folder that holds the repository's packages, such as `packages` or `libs`. */
  readonly packagesFolder: string
  /** Script name most members use to run `tsc`; none when no member has one. */
  readonly typeCheckScript: Option.Option<string>
  /** TypeScript version most members use, copied as written (also `catalog:`); none when no member lists it. */
  readonly typescriptVersion: Option.Option<string>
  /** Whether the root depends on Prettier or has its configuration. */
  readonly usesPrettier: boolean
}

/** Task runners named in the setup question. */
export type TaskRunner = 'Turbo' | 'Nx'

/** The monorepo whose root is the working directory. */
export type WorkspaceInfo = {
  /** Its package manager. */
  readonly packageManager: PackageManager
  /** Workspace patterns as declared, exclusions (`!`) included. */
  readonly entries: ReadonlyArray<string>
  /** Member packages, sorted by folder; never empty. */
  readonly members: ReadonlyArray<WorkspaceMember>
  /** Task runners found at the root. */
  readonly taskRunners: ReadonlyArray<TaskRunner>
  /** Name in the root `package.json`, when it has one. */
  readonly rootName: Option.Option<string>
  /** Name of the root folder itself. */
  readonly rootFolder: string
  /** Conventions the generated packages follow. */
  readonly conventions: WorkspaceConventions
}

/** How the workspace patterns treat a folder: a member, left out by a `!` pattern, or not mentioned. */
export type FolderCoverage = 'covered' | 'excluded' | 'uncovered'

/** Folders of the two generated packages, as shown to the user: relative to the root with a leading `./`. */
export type PackageFolders = {
  /** SDK package folder. */
  readonly sdk: string
  /** MCP package folder. */
  readonly mcp: string
}

/** New contents for one existing file, prepared in memory. */
export type FileEdit = {
  /** File relative to the root. */
  readonly path: string
  /** Complete new contents. */
  readonly content: string
}

/** What adding the SDK to one member's `package.json` would do. */
export type DependencyEdit =
  /** The dependency is already there in the right form. */
  | { readonly kind: 'unchanged' }
  /** The member does not list the package yet. */
  | { readonly kind: 'add'; readonly edit: FileEdit }
  /** The member lists it with another version or in another group; `edit` replaces that entry. */
  | {
      readonly kind: 'replace'
      /** Group that lists it now. */
      readonly group: DependencyGroup
      /** Version it has now. */
      readonly version: string
      readonly edit: FileEdit
    }

/** Platform services the workspace code reads and writes files with. */
export type WorkspaceDeps = {
  /** Platform file system. */
  readonly fs: FileSystem.FileSystem
  /** Platform path service. */
  readonly path: Path.Path
  /** Absolute monorepo root: the working directory. */
  readonly root: string
}

/** Reads the monorepo in the working directory and edits its files; see `Workspace`. */
export type WorkspaceShape = {
  /**
   * Describe the monorepo whose root is the working directory.
   * @returns The workspace, or none when the package manager in use declares no workspace there or it has no members.
   */
  readonly inspect: Effect.Effect<Option.Option<WorkspaceInfo>>
  /**
   * Prepare adding package folders to the workspace declaration.
   * @param workspace - Result of `inspect`.
   * @param folders - Package folders relative to the root.
   * @returns The edited declaration, or none when every folder is covered; `OutputWriteFailed` when the file cannot be read or edited.
   */
  readonly prepareEntries: (
    workspace: WorkspaceInfo,
    folders: ReadonlyArray<string>,
  ) => Effect.Effect<Option.Option<FileEdit>, OutputWriteFailed>
  /**
   * Prepare adding a workspace package to one member's `dependencies`.
   * @param workspace - Result of `inspect`.
   * @param member - Member that will use the package.
   * @param packageName - Package to depend on.
   * @returns What would change; `OutputWriteFailed` when the file cannot be read.
   */
  readonly prepareDependency: (
    workspace: WorkspaceInfo,
    member: WorkspaceMember,
    packageName: string,
  ) => Effect.Effect<DependencyEdit, OutputWriteFailed>
  /**
   * Write one prepared edit, replacing the file in a single step.
   * @param edit - Edit from `prepareEntries` or `prepareDependency`.
   * @returns Completion; `OutputWriteFailed` naming the file, which is then unchanged.
   */
  readonly write: (edit: FileEdit) => Effect.Effect<void, OutputWriteFailed>
}
