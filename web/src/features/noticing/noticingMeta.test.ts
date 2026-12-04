import { describe, expect, it } from 'vitest'
import type { Noticing } from '../../api/noticingTypes'
import { appendTo, becameLabel, matchesNoticing, previewOf, sortNoticings, titleOf } from './noticingMeta'

const made = (over: Partial<Noticing>): Noticing => ({
  id: 'n', title: '', body: 'Fake lift says capacity 8', topic_ids: [], starred: false, observation_ids: [], premise_ids: [], joke_ids: [],
  version: 1, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z', ...over,
})

describe('noticings', () => {
  it('uses the first line when there is no title', () => {
    const n = made({ body: '\n Fake first line \nFake second' })
    expect(titleOf(n)).toBe('Fake first line')
    expect(previewOf(n)).toBe('Fake second')
    expect(previewOf(made({ title: 'Fake title', body: 'Fake words' }))).toBe('Fake words')
  })

  it('adds to the end after a blank line', () => {
    expect(appendTo('Fake one\n\n', ' Fake two ')).toBe('Fake one\n\nFake two')
    expect(appendTo('', 'Fake two')).toBe('Fake two')
  })

  it('filters by words, any of the picked topics, and the star', () => {
    const n = made({ topic_ids: ['a', 'b'], starred: true })
    expect(matchesNoticing(n, { query: 'LIFT', topicIds: ['b', 'c'], star: 'starred' })).toBe(true)
    expect(matchesNoticing(n, { query: '', topicIds: ['c'], star: 'all' })).toBe(false)
    expect(matchesNoticing(n, { query: '', topicIds: [], star: 'unstarred' })).toBe(false)
    expect(matchesNoticing(made({}), { query: '', topicIds: ['a'], star: 'all' })).toBe(false)
  })

  it('sorts by when it was noticed or last changed', () => {
    const old = made({ id: 'old', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-12-03T00:00:00Z' })
    const fresh = made({ id: 'fresh', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-02T00:00:00Z' })
    const ids = (sort: Parameters<typeof sortNoticings>[1]) => sortNoticings([old, fresh], sort).map((n) => n.id)
    expect(ids('new')).toEqual(['fresh', 'old'])
    expect(ids('old')).toEqual(['old', 'fresh'])
    expect(ids('changed')).toEqual(['old', 'fresh'])
    expect(ids('unchanged')).toEqual(['fresh', 'old'])
  })

  it('says what came from it', () => {
    expect(becameLabel(made({ observation_ids: ['o'], joke_ids: ['j', 'k'] }))).toBe('1 observation · 2 jokes')
    expect(becameLabel(made({}))).toBe('')
  })
})
