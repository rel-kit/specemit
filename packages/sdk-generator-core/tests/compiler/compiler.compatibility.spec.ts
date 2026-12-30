/**
 * Spec for the logging of the synchronous compiler facade. Its runs start
 * their own fibers, so a host hands them a level and a stream through
 * `setCompatibilityLogging`; a library caller that sets nothing keeps Effect's
 * defaults. Each test renders a `TypeScriptFile` and records which console
 * method Effect's logger called; the setting is reset after every test.
 */
import { afterEach, describe, expect, it, vi } from '@effect/vitest'
import { setCompatibilityLogging } from '../../src/generator/compiler/compiler.compatibility'
import { TypeScriptFile } from '../../src/generator/compiler/index'

/**
 * Render one file through the facade.
 * @returns Number of log calls on stdout (`console.log`) and stderr (`console.error`).
 */
const renderLogged = () => {
  const stdout = vi.spyOn(console, 'log').mockImplementation(() => {})
  const stderr = vi.spyOn(console, 'error').mockImplementation(() => {})
  const file = new TypeScriptFile({ dir: '', name: 'types.ts' })
  file.add('first();')
  file.toString()
  return { stdout: stdout.mock.calls.length, stderr: stderr.mock.calls.length }
}

afterEach(() => {
  setCompatibilityLogging(undefined)
  vi.restoreAllMocks()
})

describe('synchronous compiler facade logging', () => {
  it("keeps Effect's default level and stream when nothing is set", () => {
    // Only the Info line of the render; the Debug lines stay hidden.
    expect(renderLogged()).toEqual({ stdout: 1, stderr: 0 })
  })

  it('logs on the stream and at the level the host sets', () => {
    setCompatibilityLogging({ minimumLogLevel: 'Debug', logToStderr: true })
    const logged = renderLogged()
    expect(logged.stdout).toBe(0)
    expect(logged.stderr).toBeGreaterThan(1)
  })

  it('logs nothing at level None', () => {
    setCompatibilityLogging({ minimumLogLevel: 'None', logToStderr: true })
    expect(renderLogged()).toEqual({ stdout: 0, stderr: 0 })
  })

  it("returns to Effect's defaults when the setting is cleared", () => {
    setCompatibilityLogging({ minimumLogLevel: 'Debug', logToStderr: true })
    setCompatibilityLogging(undefined)
    expect(renderLogged()).toEqual({ stdout: 1, stderr: 0 })
  })
})
