/**
 * Spec for the rule that names an operation's group when the SDK is
 * generated with `grouping: 'tag'` (`sdkGrouping.ts`): a tag becomes a
 * camel-case identifier, accents are transliterated, and a tag with no name
 * of its own gives no group, and for the two name
 * functions every emitter reads (`getOperationNamespaceName`,
 * `getOperationResourceName`), which must return the stamped group for both
 * the namespace and the resource and fall back to the path without a stamp.
 * Pure functions, no services.
 */
import { expect, it } from '@effect/vitest'
import {
  getOperationNamespaceName,
  getOperationResourceName,
  getSdkMethodPath,
} from '../../src/generator/generate/oopUtils'
import {
  defaultSdkGrouping,
  sdkGroupingModes,
  tagGroupName,
} from '../../src/generator/generate/sdkGrouping'
import type { Operation } from '../../src/openapi/common/interfaces/client'
import type { PlacedOperation } from './sdk-grouping.types'

/**
 * Build an operation for the name functions.
 * @param fields - Name, path, service and, in tag mode, the stamped group.
 * @returns The fields as an `Operation`.
 */
const operation = (fields: PlacedOperation): Operation =>
  // Invariant: the three functions under test read only the picked fields.
  fields as Operation

it('lists path first, as the default', () => {
  expect(sdkGroupingModes).toEqual(['path', 'tag'])
  expect(defaultSdkGrouping).toBe('path')
})

it('turns a tag into a camel-case group', () => {
  expect(tagGroupName('chat')).toBe('chat')
  expect(tagGroupName('admin.apps')).toBe('adminApps')
  expect(tagGroupName('User Groups')).toBe('userGroups')
  expect(tagGroupName('user_groups')).toBe('userGroups')
})

it('transliterates accents instead of dropping the letters', () => {
  expect(tagGroupName('Ünïcode tag')).toBe('unicodeTag')
  expect(tagGroupName('Café')).toBe(tagGroupName('cafe'))
})

it('gives no group to a missing tag or one without a name of its own', () => {
  for (const tag of [undefined, '', '  ', 'default', 'Default', '123', '🎉'])
    expect(tagGroupName(tag)).toBeUndefined()
  // Two different tags must not meet in one placeholder group.
  expect(tagGroupName('日本語')).toBeUndefined()
  expect(tagGroupName('中文')).toBeUndefined()
})

it('drops leading digits and keeps a reserved word a valid identifier', () => {
  expect(tagGroupName('2fa codes')).toBe('faCodes')
  expect(tagGroupName('delete')).toBe('apiDelete')
})

it('places a stamped operation under its group alone', () => {
  const stamped = operation({
    name: 'chatPostMessage',
    path: '/chat.postMessage',
    service: 'Chat',
    sdkGroupName: 'chat',
  })
  expect(getOperationNamespaceName(stamped)).toBe('chat')
  expect(getOperationResourceName(stamped)).toBe('chat')
  expect(getSdkMethodPath(stamped)).toBe('sdk.chat.chatPostMessage')
})

it('places an operation without a stamp by its path and tag', () => {
  const plain = operation({
    name: 'chatPostMessage',
    path: '/chat.postMessage',
    service: 'Chat',
  })
  expect(getOperationNamespaceName(plain)).toBe('chat.postMessage')
  expect(getOperationResourceName(plain)).toBe('Chat')
  expect(getSdkMethodPath(plain)).toBe(
    'sdk.chatPostMessage.chat.chatPostMessage',
  )
})
