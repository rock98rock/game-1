import type { Direction, OpenPlay, PlayResult, PricePoint } from '../game/types'

export interface GameEvents {
  'charge:start': { direction: Direction }
  'charge:cancel': undefined
  'play:enter': OpenPlay
  'play:close': PlayResult
  'chart:tick': PricePoint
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
    this.listeners.get(event)?.forEach((handler) => handler(data))
  }
}

export const eventBus = new EventBus()
