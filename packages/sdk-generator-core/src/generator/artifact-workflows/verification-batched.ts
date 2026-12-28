/**
 * The type-check used for very large generated projects. One `tsc` process
 * holds every file's resolved types at once, which for Cloudflare's SDK
 * (2,116 files) needs more than 4 GB. `batchedCheckRunner` is a small Node
 * program, written next to the project and run in its place, that parses every
 * file once and then checks them a batch at a time, building a fresh program
 * (and so a fresh type checker) per batch; the checker's memory is released
 * between batches while the parsed files are reused. A file that is one large
 * object type, such as the operation map in `types/tree.ts`, is checked in
 * slices: each slice keeps the imports and a run of members and blanks the
 * others, so every member is still checked and line numbers stay true. Errors
 * are printed in `tsc`'s format, so the caller reads both checks the same way.
 * Projects below `batchedCheckBytes` keep the single `tsc` process.
 */
import * as Duration from 'effect/Duration'
import type { VerificationLimit } from './verification-limit.types'

/** Size of generated files from which the batched check is used. */
export const batchedCheckBytes = 12 * 1024 * 1024

/** File name the runner is written under, next to the project's tsconfig. */
export const batchedCheckRunnerFile = 'specemit-verify-runner.mjs'

/** How much longer than one `tsc` run the batched check may take. */
const batchedTimeFactor = 4

/**
 * Whether a project is large enough for the batched check.
 * @param limit - Limit carrying the project's size.
 * @returns `true` at or above `batchedCheckBytes`.
 */
export const needsBatchedCheck = (limit: VerificationLimit): boolean =>
  limit.bytes >= batchedCheckBytes

/**
 * Give the batched check the extra time its repeated program setup costs.
 * @param limit - Limit decided for the project.
 * @returns The same limit when the duration was configured; otherwise the scaled duration times four.
 */
export const batchedCheckLimit = (
  limit: VerificationLimit,
): VerificationLimit =>
  limit.source === 'configured'
    ? limit
    : { ...limit, duration: Duration.times(limit.duration, batchedTimeFactor) }

/**
 * Source of the runner. It reads `tsconfig.json` from its working directory,
 * loads `typescript` from that directory's `node_modules`, prints at most 20
 * errors and exits 1 when any file has an error.
 */
export const batchedCheckRunner = String.raw`// Batched type-check: one program per batch so checker memory is released between batches.
import { createRequire } from 'node:module'
import path from 'node:path'
const dir = process.cwd()
const batchBytes = 400000
const splitBytes = 100000
const maxPrinted = 20
const ts = createRequire(path.join(dir, 'runner.js'))('typescript')
const fail = (text) => { console.log(text); process.exit(1) }
const config = ts.getParsedCommandLineOfConfigFile(path.join(dir, 'tsconfig.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (d) => fail(ts.flattenDiagnosticMessageText(d.messageText, '\n')),
})
const host = ts.createCompilerHost(config.options)
const parsed = new Map()
const virtual = new Map()
const readSource = host.getSourceFile.bind(host)
host.getSourceFile = (name, options, onError, create) => {
  if (!parsed.has(name)) {
    const text = virtual.get(name)
    parsed.set(name, text === undefined ? readSource(name, options, onError, create) : ts.createSourceFile(name, text, options))
  }
  return parsed.get(name)
}
const fileExists = host.fileExists.bind(host)
host.fileExists = (name) => virtual.has(name) || fileExists(name)
const readFile = host.readFile.bind(host)
host.readFile = (name) => virtual.get(name) ?? readFile(name)

// A file that is one large object type (the operation map) is checked in slices:
// each slice keeps the imports and a run of members and blanks the rest, so line numbers stay true.
const slices = (name) => {
  const text = ts.sys.readFile(name) ?? ''
  if (text.length < splitBytes) return []
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.ES2022)
  const rest = source.statements.filter((s) => !ts.isImportDeclaration(s))
  const alias = rest.length === 1 && ts.isTypeAliasDeclaration(rest[0]) && ts.isTypeLiteralNode(rest[0].type) ? rest[0] : undefined
  if (!alias) return []
  const members = alias.type.members
  const groups = []
  for (let start = 0; start < members.length; ) {
    let end = start, size = 0
    while (end < members.length && (end === start || size < splitBytes)) size += members[end++].getFullWidth()
    groups.push([start, end]); start = end
  }
  if (groups.length < 2) return []
  const blank = (from, to) => text.slice(from, to).replace(/[^\n]/g, ' ')
  return groups.map(([start, end], index) => {
    const from = members[start].getFullStart(), to = members[end - 1].getEnd()
    const part = name.slice(0, -3) + '.__part' + index + '.ts'
    virtual.set(part, text.slice(0, members.pos) + blank(members.pos, from) + text.slice(from, to) + blank(to, members.end) + text.slice(members.end))
    return { check: part, report: name, bytes: to - from }
  })
}

const units = []
for (const name of config.fileNames) {
  const parts = slices(name)
  if (parts.length) units.push({ check: name, report: name, bytes: 0, syntaxOnly: true }, ...parts)
  else units.push({ check: name, report: name, bytes: ts.sys.getFileSize?.(name) ?? 0 })
}
const batches = []
for (let i = 0; i < units.length; ) {
  let j = i, size = 0
  while (j < units.length && (j === i || size + units[j].bytes <= batchBytes)) size += units[j++].bytes
  batches.push(units.slice(i, j)); i = j
}
let errors = 0
const report = (unit, diagnostic) => {
  errors += 1
  if (errors > maxPrinted) return
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ').slice(0, 400)
  const file = diagnostic.file
  if (!file) return console.log('error TS' + diagnostic.code + ': ' + message)
  const { line, character } = file.getLineAndCharacterOfPosition(diagnostic.start ?? 0)
  const shown = file.fileName === unit.check ? unit.report : file.fileName
  console.log(path.relative(dir, shown) + '(' + (line + 1) + ',' + (character + 1) + '): error TS' + diagnostic.code + ': ' + message)
}
batches.forEach((batch, index) => {
  const program = ts.createProgram({
    rootNames: [...config.fileNames, ...batch.filter((u) => u.check !== u.report).map((u) => u.check)],
    options: config.options,
    host,
  })
  if (index === 0)
    for (const d of [...program.getOptionsDiagnostics(), ...program.getGlobalDiagnostics()]) report(batch[0], d)
  for (const unit of batch) {
    const source = program.getSourceFile(unit.check)
    if (!source) continue
    for (const d of program.getSyntacticDiagnostics(source)) report(unit, d)
    if (!unit.syntaxOnly) for (const d of program.getSemanticDiagnostics(source)) report(unit, d)
  }
})
if (errors > maxPrinted) console.log('... and ' + (errors - maxPrinted) + ' more errors.')
process.exit(errors ? 1 : 0)
`
