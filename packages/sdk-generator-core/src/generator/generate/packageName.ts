/**
 * The package name rule shared by the generated `package.json` and by callers
 * that must know the final name beforehand, such as `specemit init`, which
 * writes it into other packages' dependencies. Pure and synchronous.
 */

/** Characters a generated package name cannot hold, in runs. */
const packageNamePattern = /[^a-z0-9._~@/-]+/gi

/**
 * Normalize a package name the way the generated `package.json` does.
 * @param name - Name as configured or typed.
 * @returns The name in lower case, with each run of unsupported characters as one hyphen and no hyphen at either end; empty when nothing is left.
 */
export const normalizePackageName = (name: string): string =>
  name
    .trim()
    .toLowerCase()
    .replace(packageNamePattern, '-')
    .replace(/^-+|-+$/g, '')
