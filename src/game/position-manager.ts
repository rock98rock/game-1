import type { Direction, PositionEntry, OpenPosition, PlayResult } from './types'
import { GAME_CONFIG } from './config'
import { calculatePnL, settlePnL } from './pnl-calculator'

export class PositionManager {
  private bankroll: number = GAME_CONFIG.STARTING_BANKROLL
  private entries: PositionEntry[] = []
  private direction: Direction | null = null
  private history: PlayResult[] = []
  private cachedAvgPrice: number | null = null
  private cachedTotalSize = 0

  getBankroll(): number {
    return this.bankroll
  }

  getFreeBankroll(): number {
    return this.bankroll - this.cachedTotalSize
  }

  getOpenPosition(): OpenPosition | null {
    if (this.entries.length === 0 || this.direction === null) {
      return null
    }
    return {
      direction: this.direction,
      entries: this.entries,
      totalSize: this.cachedTotalSize,
      weightedAvgPrice: this.getWeightedAvgPrice(),
    }
  }

  getWeightedAvgPrice(): number {
    if (this.entries.length === 0) return 0
    if (this.cachedAvgPrice !== null) return this.cachedAvgPrice

    const weightedSum = this.entries.reduce((sum, e) => sum + e.sizeCoins * e.entryPrice, 0)
    this.cachedAvgPrice = weightedSum / this.cachedTotalSize
    return this.cachedAvgPrice
  }

  addEntry(
    dir: Direction,
    sizePercent: number,
    price: number,
    time: number,
  ): PositionEntry | null {
    // Reject opposite direction
    if (this.direction !== null && this.direction !== dir) {
      return null
    }

    // Reject if at max entries
    if (this.entries.length >= GAME_CONFIG.MAX_POSITION_ENTRIES) {
      return null
    }

    const freeBankroll = this.getFreeBankroll()
    if (freeBankroll < 1) {
      return null
    }

    const sizeCoins = freeBankroll * sizePercent
    const entry: PositionEntry = {
      direction: dir,
      sizeCoins,
      entryPrice: price,
      entryTime: time,
    }

    this.entries.push(entry)
    this.cachedTotalSize += sizeCoins
    this.direction = dir
    this.cachedAvgPrice = null
    return entry
  }

  closeAll(price: number, time: number): PlayResult | null {
    if (this.entries.length === 0 || this.direction === null) {
      return null
    }

    const totalSize = this.cachedTotalSize
    const avgPrice = this.getWeightedAvgPrice()
    let earliestTime = Infinity
    for (const e of this.entries) {
      if (e.entryTime < earliestTime) earliestTime = e.entryTime
    }

    const pnl = calculatePnL(this.direction, totalSize, avgPrice, price)

    const result: PlayResult = {
      direction: this.direction,
      size: totalSize,
      entryPrice: avgPrice,
      exitPrice: price,
      pnl,
      holdDurationMs: time - earliestTime,
    }

    this.bankroll = settlePnL(this.bankroll, pnl)
    this.entries = []
    this.cachedTotalSize = 0
    this.direction = null
    this.cachedAvgPrice = null
    this.history.push(result)
    return result
  }

  closePartial(percent: number, price: number, time: number): PlayResult | null {
    if (this.entries.length === 0 || this.direction === null) {
      return null
    }

    if (percent >= 1.0) {
      return this.closeAll(price, time)
    }

    const totalSize = this.cachedTotalSize
    const closingSize = totalSize * percent
    const avgPrice = this.getWeightedAvgPrice()
    let earliestTime = Infinity
    for (const e of this.entries) {
      if (e.entryTime < earliestTime) earliestTime = e.entryTime
    }

    const pnl = calculatePnL(this.direction, closingSize, avgPrice, price)

    const result: PlayResult = {
      direction: this.direction,
      size: closingSize,
      entryPrice: avgPrice,
      exitPrice: price,
      pnl,
      holdDurationMs: time - earliestTime,
    }

    this.bankroll = settlePnL(this.bankroll, pnl)

    // Proportionally reduce all entries in-place, remove dust
    const remaining = 1 - percent
    let j = 0
    let newTotalSize = 0
    for (let i = 0; i < this.entries.length; i++) {
      const reduced = this.entries[i]!.sizeCoins * remaining
      if (reduced >= 1) {
        this.entries[j] = { ...this.entries[i]!, sizeCoins: reduced }
        newTotalSize += reduced
        j++
      }
    }
    this.entries.length = j
    this.cachedTotalSize = newTotalSize

    // If all entries are dust, clear position
    if (this.entries.length === 0) {
      this.direction = null
      this.cachedTotalSize = 0
    }

    this.cachedAvgPrice = null
    this.history.push(result)
    return result
  }

  getLivePnL(currentPrice: number): number {
    if (this.entries.length === 0) return 0

    let total = 0
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i]!
      total += calculatePnL(e.direction, e.sizeCoins, e.entryPrice, currentPrice)
    }
    return total
  }

  getHistory(): readonly PlayResult[] {
    return this.history
  }

  hasOpenPlay(): boolean {
    return this.entries.length > 0
  }

  reset(): void {
    this.bankroll = GAME_CONFIG.STARTING_BANKROLL
    this.entries = []
    this.direction = null
    this.history = []
    this.cachedAvgPrice = null
    this.cachedTotalSize = 0
  }
}
