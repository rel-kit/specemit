import { describe, expect, it } from 'vitest'

import {
  collectPublicNameCollisions,
  resolvePublicNameCollisions,
  unique,
} from '../unique'

describe('unique', () => {
  it.each([
    { arr: ['a', 'b', 'c'], index: 0, result: true, value: 'a' },
    { arr: ['a', 'b', 'c'], index: 1, result: false, value: 'a' },
    { arr: ['a', 'b', 'c'], index: 2, result: false, value: 'a' },
    { arr: ['z', 'a', 'b'], index: 1, result: true, value: 'a' },
    { arr: ['y', 'z', 'a'], index: 2, result: true, value: 'a' },
  ])(
    'unique($value, $index, $arr) -> $result',
    ({ value, index, arr, result }) => {
      expect(unique(value, index, arr)).toEqual(result)
    },
  )

  it.each([
    { expected: ['a', 'b', 'c'], input: ['a', 'a', 'b', 'c', 'b', 'b'] },
    { expected: [1, 2, 3, 4, 5, 6], input: [1, 2, 3, 4, 4, 5, 6, 3] },
  ])(
    'should filter: $input to the unique array: $expected',
    ({ input, expected }) => {
      expect(input.filter(unique)).toEqual(expected)
    },
  )
})

describe('resolvePublicNameCollisions', () => {
  it('suffixes duplicate public names deterministically', () => {
    expect(
      resolvePublicNameCollisions(['createUser', 'listUsers', 'createUser']),
    ).toEqual([
      {
        collisionIndex: 0,
        hasCollision: false,
        normalizedName: 'createuser',
        originalName: 'createUser',
        publicName: 'createUser',
      },
      {
        collisionIndex: 0,
        hasCollision: false,
        normalizedName: 'listusers',
        originalName: 'listUsers',
        publicName: 'listUsers',
      },
      {
        collisionIndex: 1,
        hasCollision: true,
        normalizedName: 'createuser',
        originalName: 'createUser',
        publicName: 'createUser1',
      },
    ])
  })

  it('collects public name collisions by normalized name', () => {
    const resolutions = resolvePublicNameCollisions([
      'Pet',
      'Store',
      'pet',
      'Pet ',
    ])

    expect(collectPublicNameCollisions(resolutions)).toEqual([
      {
        count: 3,
        normalizedName: 'pet',
        originalNames: ['Pet', 'pet', 'Pet '],
      },
    ])
  })
})
