import { describe, expect, it } from 'vitest'
import { FEATURE_KEYS } from '@shared/types'
import en from '../../messages/en.json'
import hu from '../../messages/hu.json'

type Tree = { [key: string]: string | Tree }

/** Every key as a dotted path, so a missing or extra one shows up by name. */
const paths = (tree: Tree, prefix = ''): string[] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : paths(value, `${prefix}${key}.`)
  )

describe('messages', () => {
  it('has the same keys in English and Hungarian', () => {
    expect(paths(hu as Tree).sort()).toEqual(paths(en as Tree).sort())
  })

  it('describes every feature in both languages', () => {
    for (const messages of [en, hu]) {
      for (const key of FEATURE_KEYS) {
        for (const suffix of ['', 'Description', 'Off']) {
          expect(messages.SettingsPage).toHaveProperty(`feature_${key}${suffix}`)
        }
      }
    }
  })
})
