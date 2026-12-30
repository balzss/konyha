import { describe, it, expect } from 'vitest'
import {
  DEFAULT_VIEW_PREFERENCES,
  filtersActive,
  isExtraStatusFilter,
  matchesStatusFilter,
  parseViewPreferences,
} from '@/lib/view-preferences'

describe('parseViewPreferences', () => {
  it('returns the defaults when nothing is stored', () => {
    expect(parseViewPreferences(null)).toEqual(DEFAULT_VIEW_PREFERENCES)
    expect(parseViewPreferences(undefined)).toEqual(DEFAULT_VIEW_PREFERENCES)
    expect(parseViewPreferences('')).toEqual(DEFAULT_VIEW_PREFERENCES)
  })

  it('reads valid stored values', () => {
    const raw = JSON.stringify({
      sort: 'title-desc',
      layout: 'grid',
      gridCols: 3,
      status: 'ready_public',
    })
    expect(parseViewPreferences(raw)).toEqual({
      sort: 'title-desc',
      layout: 'grid',
      gridCols: 3,
      status: 'ready_public',
    })
  })

  it('keeps a stored contributed filter', () => {
    expect(parseViewPreferences(JSON.stringify({ status: 'contributed' })).status).toBe(
      'contributed'
    )
  })

  it('falls back field by field for invalid values', () => {
    const raw = JSON.stringify({ sort: 'sideways', layout: 'grid', gridCols: 99, status: 'done' })
    expect(parseViewPreferences(raw)).toEqual({
      sort: DEFAULT_VIEW_PREFERENCES.sort,
      layout: 'grid',
      gridCols: DEFAULT_VIEW_PREFERENCES.gridCols,
      status: DEFAULT_VIEW_PREFERENCES.status,
    })
  })

  it('rejects non-integer and out-of-range column counts', () => {
    for (const gridCols of [1, 6, 2.5, '3', null]) {
      expect(parseViewPreferences(JSON.stringify({ gridCols })).gridCols).toBe(
        DEFAULT_VIEW_PREFERENCES.gridCols
      )
    }
  })

  it('survives corrupt or unexpected JSON', () => {
    for (const raw of ['{not json', '[]', '42', '"text"', 'null']) {
      expect(parseViewPreferences(raw)).toEqual(DEFAULT_VIEW_PREFERENCES)
    }
  })
})

describe('matchesStatusFilter', () => {
  it('matches every status for all', () => {
    expect(matchesStatusFilter({ status: 'development' }, 'all')).toBe(true)
    expect(matchesStatusFilter({ status: 'ready_private' }, 'all')).toBe(true)
    expect(matchesStatusFilter({ status: 'ready_public' }, 'all')).toBe(true)
  })

  it('matches both ready statuses for ready, but not development', () => {
    expect(matchesStatusFilter({ status: 'ready_private' }, 'ready')).toBe(true)
    expect(matchesStatusFilter({ status: 'ready_public' }, 'ready')).toBe(true)
    expect(matchesStatusFilter({ status: 'development' }, 'ready')).toBe(false)
  })

  it('matches one status exactly otherwise', () => {
    expect(matchesStatusFilter({ status: 'ready_public' }, 'ready_public')).toBe(true)
    expect(matchesStatusFilter({ status: 'ready_private' }, 'ready_public')).toBe(false)
  })

  it('matches a recipe with a guest credit for contributed, whatever its status', () => {
    expect(matchesStatusFilter({ status: 'development', guestName: 'Anna' }, 'contributed')).toBe(
      true
    )
    expect(matchesStatusFilter({ status: 'ready_public', guestName: 'Anna' }, 'contributed')).toBe(
      true
    )
    expect(matchesStatusFilter({ status: 'ready_public' }, 'contributed')).toBe(false)
    expect(matchesStatusFilter({ status: 'ready_public', guestName: null }, 'contributed')).toBe(
      false
    )
    expect(matchesStatusFilter({ status: 'ready_public', guestName: '' }, 'contributed')).toBe(
      false
    )
  })
})

describe('isExtraStatusFilter', () => {
  it('is true for the filters kept in the menu', () => {
    expect(isExtraStatusFilter('ready_public')).toBe(true)
    expect(isExtraStatusFilter('ready_private')).toBe(true)
    expect(isExtraStatusFilter('contributed')).toBe(true)
  })

  it('is false for the filters on the row', () => {
    expect(isExtraStatusFilter('all')).toBe(false)
    expect(isExtraStatusFilter('ready')).toBe(false)
    expect(isExtraStatusFilter('development')).toBe(false)
  })
})

describe('filtersActive', () => {
  it('is false for all recipes without tags', () => {
    expect(filtersActive('all', false)).toBe(false)
  })

  it('is true for a status other than all, or for tags', () => {
    expect(filtersActive('development', false)).toBe(true)
    expect(filtersActive('all', true)).toBe(true)
  })
})
