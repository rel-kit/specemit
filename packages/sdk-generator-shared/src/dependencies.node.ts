import { createRequire } from 'node:module'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'

/**
 * Resolve an executable module as a filesystem path without importing or bundling its implementation.
 * @param specifier - Declared package entrypoint, selected by the owning adapter.
 * @param owner - Importing adapter URL used by native package resolution.
 * @returns The resolved path, suitable for a scoped subprocess argument.
 * @throws Error - The declared entrypoint cannot be resolved from the importing owner.
 */
export const resolveDependencyEntrypoint = (
  specifier: string,
  owner: string,
): string => createRequire(owner).resolve(specifier)

/**
 * Locate a dependency using its importing owner's resolver, including packages with restricted exports.
 * @param name - Declared dependency name.
 * @param owner - Importing module URL; resolution never assumes root hoisting.
 * @returns The dependency's package directory suitable for a verification symlink.
 * @throws When the declared dependency is unavailable from the owner.
 */
export const resolveDependencyRoot = (name: string, owner: string): string => {
  const require = createRequire(owner)
  try {
    return path.dirname(require.resolve(`${name}/package.json`))
  } catch {
    let directory = path.dirname(require.resolve(name))
    while (directory !== path.dirname(directory)) {
      const manifest = path.join(directory, 'package.json')
      if (
        existsSync(manifest) &&
        (
          JSON.parse(readFileSync(manifest, 'utf8')) as {
            /**
             * Name retained by the portable generator contract.
             */
            name?: string
          }
        ).name === name
      )
        return directory
      directory = path.dirname(directory)
    }
    throw new Error(`Cannot locate declared dependency ${name}.`)
  }
}
