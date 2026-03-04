import type { PricePoint } from './types'
import { GAME_CONFIG } from './config'
import { createRNG } from '@/utils/rng'

/** Internal mutable slot — PricePoint is readonly for consumers */
interface MutablePricePoint {
  time: number
  price: number
}

export class ChartGenerator {
  private rng: () => number
  private buffer: MutablePricePoint[]
  private writeIndex = 0
  private count = 0
  private elapsed = 0
  private time = 0
  private momentum = 0

  // Cached read buffer — rebuilt only when new point is generated
  private _cachedBuffer: PricePoint[] = []
  private _bufferDirty = true

  constructor(seed: number) {
    this.rng = createRNG(seed)
    this.buffer = Array.from(
      { length: GAME_CONFIG.CHART_MAX_POINTS },
      () => ({ time: 0, price: GAME_CONFIG.CHART_PRICE_START }),
    )
    this.buffer[0]!.time = 0
    this.buffer[0]!.price = GAME_CONFIG.CHART_PRICE_START
    this.writeIndex = 1
    this.count = 1
    this._bufferDirty = true
  }

  tick(deltaMs: number): void {
    this.elapsed += deltaMs

    while (this.elapsed >= GAME_CONFIG.CHART_TICK_MS) {
      this.elapsed -= GAME_CONFIG.CHART_TICK_MS
      this.time += GAME_CONFIG.CHART_TICK_MS
      this.generatePoint()
    }
  }

  getCurrentPrice(): number {
    if (this.count === 0) return GAME_CONFIG.CHART_PRICE_START
    const idx = (this.writeIndex - 1 + GAME_CONFIG.CHART_MAX_POINTS) % GAME_CONFIG.CHART_MAX_POINTS
    return this.buffer[idx]!.price
  }

  getBuffer(): readonly PricePoint[] {
    if (!this._bufferDirty) return this._cachedBuffer
    this._bufferDirty = false

    if (this.count <= 0) {
      this._cachedBuffer.length = 0
      return this._cachedBuffer
    }

    this._cachedBuffer.length = this.count
    const start = this.count < GAME_CONFIG.CHART_MAX_POINTS
      ? 0
      : this.writeIndex
    for (let i = 0; i < this.count; i++) {
      this._cachedBuffer[i] = this.buffer[(start + i) % GAME_CONFIG.CHART_MAX_POINTS]!
    }
    return this._cachedBuffer
  }

  reset(seed: number): void {
    this.rng = createRNG(seed)
    for (let i = 0; i < GAME_CONFIG.CHART_MAX_POINTS; i++) {
      this.buffer[i]!.time = 0
      this.buffer[i]!.price = GAME_CONFIG.CHART_PRICE_START
    }
    this.writeIndex = 1
    this.count = 1
    this.elapsed = 0
    this.time = 0
    this.momentum = 0
    this._bufferDirty = true
    this._cachedBuffer.length = 0
  }

  private generatePoint(): void {
    const prevPrice = this.getCurrentPrice()

    // Random walk with momentum and mean reversion
    const noise = (this.rng() - 0.5) * 2 // [-1, 1]
    const meanReversion =
      (GAME_CONFIG.CHART_PRICE_START - prevPrice) * 0.002
    this.momentum = this.momentum * 0.95 + noise * 0.3
    const change = this.momentum + meanReversion + noise * 0.5

    const newPrice = Math.max(1, prevPrice + change)

    // Mutate preallocated slot — no object allocation
    const slot = this.buffer[this.writeIndex]!
    slot.time = this.time
    slot.price = newPrice

    this.writeIndex = (this.writeIndex + 1) % GAME_CONFIG.CHART_MAX_POINTS
    this.count = Math.min(this.count + 1, GAME_CONFIG.CHART_MAX_POINTS)
    this._bufferDirty = true
  }
}
