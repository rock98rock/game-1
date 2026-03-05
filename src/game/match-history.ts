import type { MatchHistoryEntry } from './types'
import { DIFFICULTY_CONFIG } from './config'

const STORAGE_KEY = 'scalpr_match_history'

export interface MatchStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function loadEntries(storage: MatchStorage): MatchHistoryEntry[] {
  const raw = storage.getItem(STORAGE_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed as MatchHistoryEntry[]
  } catch {
    return []
  }
}

function saveEntries(storage: MatchStorage, entries: MatchHistoryEntry[]): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

export function createMatchHistory(storage?: MatchStorage) {
  const store: MatchStorage = storage ?? {
    getItem: (k: string) => localStorage.getItem(k),
    setItem: (k: string, v: string) => localStorage.setItem(k, v),
  }

  return {
    saveResult(entry: MatchHistoryEntry): void {
      const entries = loadEntries(store)
      entries.push(entry)
      // Trim oldest if over capacity
      const trimmed = entries.length > DIFFICULTY_CONFIG.MAX_STORED
        ? entries.slice(entries.length - DIFFICULTY_CONFIG.MAX_STORED)
        : entries
      saveEntries(store, trimmed)
    },

    getRecent(count: number): MatchHistoryEntry[] {
      const entries = loadEntries(store)
      return entries.slice(-count)
    },

    getStats(): { wins: number; games: number } {
      const entries = loadEntries(store)
      const wins = entries.filter(e => e.won).length
      return { wins, games: entries.length }
    },

    clear(): void {
      saveEntries(store, [])
    },
  }
}
