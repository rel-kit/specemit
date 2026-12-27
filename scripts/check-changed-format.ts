import path from 'node:path'
const root = path.resolve(import.meta.dirname, '..')
const git = async (args: string[]) => {
  const child = Bun.spawn(['git', ...args], {
    cwd: root,
    stdout: 'pipe',
    stderr: 'inherit',
  })
  const output = await new Response(child.stdout).text()
  if (await child.exited) throw new Error('Unable to determine changed files')
  return output.split('\0').filter(Boolean)
}
const base = process.env.FORMAT_BASE_REF
const files = [
  ...new Set(
    base
      ? await git([
          'diff',
          '--name-only',
          '--diff-filter=ACMR',
          '-z',
          `${base}...HEAD`,
        ])
      : [
          ...(await git([
            'diff',
            '--name-only',
            '--diff-filter=ACMR',
            '-z',
            'HEAD',
          ])),
          ...(await git(['ls-files', '--others', '--exclude-standard', '-z'])),
        ],
  ),
].filter(
  (file) =>
    /\.(?:ts|tsx|js|mjs|json|md|mdx|yaml|yml)$/.test(file) &&
    !file.startsWith('repos/') &&
    file !== 'apps/docs/next-env.d.ts',
)
if (files.length) {
  const child = Bun.spawn(
    ['bun', 'x', '--no-install', 'prettier', '--check', ...files],
    { cwd: root, stdout: 'inherit', stderr: 'inherit' },
  )
  process.exitCode = await child.exited
}
