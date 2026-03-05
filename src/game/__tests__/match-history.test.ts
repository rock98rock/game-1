import { describe, it, expect, beforeEach } from 'vitest'
import { createMatchHistory } from '../match-history'
import type { MatchHistoryEntry } from '../types'
import { DIFFICULTY_CONFIG } from '../config'

function createMemoryStorage(): { getItem(k: string): string | null; setItem(k: string, v: string): void } {
  const store = new Map<string, string>()
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  }
}

function makeEntry(won: boolean, marginPercent = 10, timestamp = Date.now()): MatchHistoryEntry {
  return { won, marginPercent, timestamp }
}

describe('createMatchHistory', () => {
  let storage: ReturnType<typeof createMemoryStorage>

  beforeEach(() => {
    storage = createMemoryStorage()
  })

  it('returns empty array when no history exists', () => {
    const history = createMatchHistory(storage)
    expect(history.getRecent(5)).toEqual([])
  })

  it('returns zero stats when no history exists', () => {
    const history = createMatchHistory(storage)
    expect(history.getStats()).toEqual({ wins: 0, games: 0 })
  })

  it('saves and loads a single result', () => {
    const history = createMatchHistory(storage)
    const entry = makeEntry(true, 15)
    history.saveResult(entry)

    const recent = history.getRecent(5)
    expect(recent).toHaveLength(1)
    expect(recent[0]!.won).toBe(true)
    expect(recent[0]!.marginPercent).toBe(15)
  })

  it('persists across instances with same storage', () => {
    const h1 = createMatchHistory(storage)
    h1.saveResult(makeEntry(true, 20))

    const h2 = createMatchHistory(storage)
    expect(h2.getRecent(5)).toHaveLength(1)
    expect(h2.getRecent(5)[0]!.won).toBe(true)
  })

  it('getRecent returns last n entries in order', () => {
    const history = createMatchHistory(storage)
    history.saveResult(makeEntry(true, 10, 1000))
    history.saveResult(makeEntry(false, -5, 2000))
    history.saveResult(makeEntry(true, 30, 3000))

    const recent = history.getRecent(2)
    expect(recent).toHaveLength(2)
    expect(recent[0]!.marginPercent).toBe(-5)
    expect(recent[1]!.marginPercent).toBe(30)
  })

  it('getRecent with count larger than entries returns all', () => {
    const history = createMatchHistory(storage)
    history.saveResult(makeEntry(true))
    history.saveResult(makeEntry(false))

    expect(history.getRecent(10)).toHaveLength(2)
  })

  it('trims to MAX_STORED entries on save', () => {
    const history = createMatchHistory(storage)
    for (let i = 0; i < DIFFICULTY_CONFIG.MAX_STORED + 5; i++) {
      history.saveResult(makeEntry(i % 2 === 0, i, i * 1000))
    }

    const all = history.getRecent(100)
    expect(all).toHaveLength(DIFFICULTY_CONFIG.MAX_STORED)
    // Oldest entries should have been trimmed — first entry should be index 5
    expect(all[0]!.marginPercent).toBe(5)
  })

  it('getStats counts wins and total games', () => {
    const history = createMatchHistory(storage)
    history.saveResult(makeEntry(true))
    history.saveResult(makeEntry(false))
    history.saveResult(makeEntry(true))
    history.saveResult(makeEntry(true))

    const stats = history.getStats()
    expect(stats.wins).toBe(3)
    expect(stats.games).toBe(4)
  })

  it('clear removes all entries', () => {
    const history = createMatchHistory(storage)
    history.saveResult(makeEntry(true))
    history.saveResult(makeEntry(false))

    history.clear()
    expect(history.getRecent(10)).toEqual([])
    expect(history.getStats()).toEqual({ wins: 0, games: 0 })
  })

  it('handles corrupted storage gracefully', () => {
    storage.setItem('scalpr_match_history', 'not valid json')
    const history = createMatchHistory(storage)
    expect(history.getRecent(5)).toEqual([])
    expect(history.getStats()).toEqual({ wins: 0, games: 0 })
  })
})
