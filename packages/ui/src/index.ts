export * from './components'
export * from './lib/utils'

export const uiWorkspace = {
  name: '@specemit/ui',
  owner: 'Shared UI',
} as const

export type UiWorkspace = typeof uiWorkspace
