import type { Direction, OpenPlay, PlayResult } from './types'
import { GAME_CONFIG } from './config'
import { calculatePnL, settlePnL } from './pnl-calculator'

export class PlayManager {
  private bankroll: number = GAME_CONFIG.STARTING_BANKROLL
  private openPlay: OpenPlay | null = null
  private history: PlayResult[] = []

  getBankroll(): number {
    return this.bankroll
  }

  hasOpenPlay(): boolean {
    return this.openPlay !== null
  }

  getOpenPlay(): OpenPlay | null {
    return this.openPlay
  }

  getHistory(): readonly PlayResult[] {
    return this.history
  }

  enterPlay(
    direction: Direction,
    sizePercent: number,
    entryPrice: number,
    entryTime: number,
  ): OpenPlay | null {
    if (this.openPlay !== null) {
      return null
    }

    if (this.bankroll < 1) {
      return null
    }

    const size = this.bankroll * sizePercent
    const play: OpenPlay = {
      direction,
      size,
      sizePercent,
      entryPrice,
      entryTime,
    }
    this.openPlay = play
    return play
  }

  closePlay(currentPrice: number, currentTime: number): PlayResult | null {
    if (this.openPlay === null) {
      return null
    }

    const pnl = calculatePnL(
      this.openPlay.direction,
      this.openPlay.size,
      this.openPlay.entryPrice,
      currentPrice,
    )

    const result: PlayResult = {
      direction: this.openPlay.direction,
      size: this.openPlay.size,
      entryPrice: this.openPlay.entryPrice,
      exitPrice: currentPrice,
      pnl,
      holdDurationMs: currentTime - this.openPlay.entryTime,
    }

    this.bankroll = settlePnL(this.bankroll, pnl)
    this.openPlay = null
    this.history.push(result)
    return result
  }

  getLivePnL(currentPrice: number): number {
    if (this.openPlay === null) {
      return 0
    }
    return calculatePnL(
      this.openPlay.direction,
      this.openPlay.size,
      this.openPlay.entryPrice,
      currentPrice,
    )
  }

  reset(): void {
    this.bankroll = GAME_CONFIG.STARTING_BANKROLL
    this.openPlay = null
    this.history = []
  }
}
