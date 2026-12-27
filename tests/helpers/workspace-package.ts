import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export type WorkspacePackageJson = {
  name?: string
  private?: boolean
  version?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  exports?: Record<string, unknown> | string
}

const repositoryRoot = join(import.meta.dir, '..', '..')

export const workspacePath = (...segments: string[]): string =>
  join(repositoryRoot, ...segments)

const readJsonFile = async <T>(path: string): Promise<T> => {
  const source = await readFile(path, 'utf8')
  return JSON.parse(source) as T
}

export const readWorkspacePackageJson = async (
  workspace: string,
): Promise<WorkspacePackageJson> =>
  readJsonFile<WorkspacePackageJson>(workspacePath(workspace, 'package.json'))

const missingWorkspaceScripts = (
  packageJson: WorkspacePackageJson,
  scripts: string[],
): string[] => {
  const existingScripts = packageJson.scripts ?? {}
  return scripts.filter((script) => typeof existingScripts[script] !== 'string')
}

export const assertWorkspaceScripts = (
  packageJson: WorkspacePackageJson,
  scripts: string[],
): void => {
  const missing = missingWorkspaceScripts(packageJson, scripts)

  if (missing.length > 0) {
    throw new Error(`Missing workspace scripts: ${missing.join(', ')}`)
  }
}
