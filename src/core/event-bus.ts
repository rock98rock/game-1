import type { Direction, MatchResult, OpenPlay, PlayResult, PositionEntry, PricePoint } from '../game/types'

export interface GameEvents {
  'charge:start': { direction: Direction }
  'charge:cancel': undefined
  'play:enter': OpenPlay
  'play:close': PlayResult
  'play:addon': PositionEntry
  'play:partial_close': PlayResult
  'chart:tick': PricePoint
  'bot:enter': { botName: string; direction: Direction; sizePercent: number }
  'bot:close': { botName: string }
  'bot:close:result': { botName: string; pnl: number; sizePercent: number }
  'chart:burst': { multiplier: number; durationTicks: number }
  'match:end': MatchResult
}

type Handler<T> = (data: T) => void

class EventBus {
  private listeners = new Map<string, Set<Handler<unknown>>>()

  on<K extends keyof GameEvents>(event: K, handler: Handler<GameEvents[K]>): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event)!.add(handler as Handler<unknown>)
  }

  off<K extends keyof GameEvents>(event: K, handler: Handler<GameEvents[K]>): void {
    this.listeners.get(event)?.delete(handler as Handler<unknown>)
  }

  emit<K extends keyof GameEvents>(event: K, data: GameEvents[K]): void {
    const handlers = this.listeners.get(event)
    if (!handlers) return
    for (const handler of handlers) {
      handler(data)
    }
  }
}

export const eventBus = new EventBus()
