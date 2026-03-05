import type { MARKET_STRUCTURE_CONFIG } from './config'

export interface SRLevel {
  readonly price: number
  readonly side: 'high' | 'low'
  readonly createdAt: number
  touches: number
}

export interface PriceLevelInfluence {
  readonly type: 'bounce' | 'breakout' | 'sfp'
  readonly strength: number
  readonly direction: 1 | -1
}

type Config = typeof MARKET_STRUCTURE_CONFIG

export class PriceLevels {
  private readonly rng: () => number
  private readonly config: Config
  private levels: SRLevel[] = []

  // Swing tracking
  private runningHigh = -Infinity
  private runningLow = Infinity
  private lastPrice = 0
  private initialized = false

  // Customizable probabilities
  private bouncePr: number
  private breakoutPr: number
  private sfpPr: number

  constructor(rng: () => number, config: Config) {
    this.rng = rng
    this.config = config
    this.bouncePr = config.BOUNCE_PROB
    this.breakoutPr = config.BREAKOUT_PROB
    this.sfpPr = config.SFP_PROB
  }

  update(price: number, time: number): void {
    // Expire old levels in-place — zero allocation
    for (let i = this.levels.length - 1; i >= 0; i--) {
      if ((time - this.levels[i]!.createdAt) >= this.config.SR_DECAY_MS) {
        this.levels.splice(i, 1)
      }
    }

    if (!this.initialized) {
      this.runningHigh = price
      this.runningLow = price
      this.lastPrice = price
      this.initialized = true
      return
    }

    // Update running extremes
    if (price > this.runningHigh) this.runningHigh = price
    if (price < this.runningLow) this.runningLow = price

    // Check for swing high: price dropped >threshold from running high
    const dropFromHigh = (this.runningHigh - price) / this.runningHigh
    if (dropFromHigh >= this.config.SWING_THRESHOLD) {
      this.addLevel({ price: this.runningHigh, side: 'high', createdAt: time, touches: 0 })
      this.runningHigh = price // reset after confirming swing
    }

    // Check for swing low: price rose >threshold from running low
    const riseFromLow = (price - this.runningLow) / this.runningLow
    if (riseFromLow >= this.config.SWING_THRESHOLD) {
      this.addLevel({ price: this.runningLow, side: 'low', createdAt: time, touches: 0 })
      this.runningLow = price // reset after confirming swing
    }

    this.lastPrice = price
  }

  /**
   * Check if price is near an S/R level and roll for outcome.
   * SIDE EFFECT: increments touch count on matched level.
   * Called once per generated price point — not safe to call multiple times per tick.
   */
  getInfluence(price: number): PriceLevelInfluence | null {
    for (const level of this.levels) {
      if (level.touches >= this.config.SR_MAX_TOUCHES) continue

      const distance = Math.abs(price - level.price) / level.price
      if (distance > this.config.SR_PROXIMITY) continue

      // Price is near this level — consume a touch and roll for outcome
      level.touches++
      const roll = this.rng()

      // Direction: at a high, price should bounce down; at a low, bounce up
      const direction: 1 | -1 = level.side === 'high' ? -1 : 1

      if (roll < this.bouncePr) {
        return { type: 'bounce', strength: 1.0, direction }
      }
      if (roll < this.bouncePr + this.breakoutPr) {
        // Breakout goes THROUGH the level — opposite of bounce
        return { type: 'breakout', strength: 1.5, direction: (direction * -1) as 1 | -1 }
      }
      // SFP — pierce through then reverse sharply
      return {
        type: 'sfp',
        strength: this.config.SFP_REVERSAL_MULT,
        direction,
      }
    }

    return null
  }

  setSFPRatio(ratio: number): void {
    // Redistribute: SFP gets `ratio`, remainder split proportionally between bounce and breakout
    this.sfpPr = ratio
    const remaining = 1.0 - ratio
    const originalBounceShare = this.config.BOUNCE_PROB / (this.config.BOUNCE_PROB + this.config.BREAKOUT_PROB)
    this.bouncePr = remaining * originalBounceShare
    this.breakoutPr = remaining * (1 - originalBounceShare)
  }

  getActiveLevels(): readonly SRLevel[] {
    return this.levels.filter(l => l.touches < this.config.SR_MAX_TOUCHES)
  }

  private addLevel(level: SRLevel): void {
    let sideCount = 0
    let oldestIdx = -1
    for (let i = 0; i < this.levels.length; i++) {
      if (this.levels[i]!.side === level.side) {
        sideCount++
        if (oldestIdx === -1) oldestIdx = i
      }
    }
    if (sideCount >= this.config.SR_MAX_LEVELS && oldestIdx !== -1) {
      this.levels.splice(oldestIdx, 1)
    }
    this.levels.push(level)
  }
}
