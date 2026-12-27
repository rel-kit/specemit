import type { UserConfig } from '../../src/types/config'

/**
 * Client name contract used by regression verification.
 */
export type ClientName = 'angular' | 'axios' | 'fetch' | 'node' | 'xhr'

/**
 * Positive parity entry contract used by regression verification.
 */
export interface PositiveParityEntry {
  /**
   * Config identity retained by the regression verification contract.
   */
  readonly configIdentity: Record<string, unknown>

  /**
   * Fixture retained by the regression verification contract.
   */
  readonly fixture: string

  /**
   * Id retained by the regression verification contract.
   */
  readonly id: string

  /**
   * User config retained by the regression verification contract.
   */
  readonly userConfig: Omit<UserConfig, 'input' | 'output'>
}
