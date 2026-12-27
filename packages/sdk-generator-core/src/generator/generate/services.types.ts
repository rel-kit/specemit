import type { Node } from '../compiler/index'

/**
 * On node contract used by SDK generation.
 * @param node - Compiler or model node examined at the current traversal position.
 * @returns Completion after the synchronous state change or validation.
 */

export type OnNode = (node: Node) => void

/**
 * On import contract used by SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @returns Completion after the synchronous state change or validation.
 */

export type OnImport = (name: string) => void
