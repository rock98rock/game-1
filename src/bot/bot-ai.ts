import type { BotAction, Direction } from '../game/types'
import { BOT_CONFIG } from '../game/config'
import { createRNG } from '../utils/rng'

type BotInternalState = 'IDLE' | 'PLAY_OPEN'

export class BotAI {
  private rng: () => number
  private state: BotInternalState = 'IDLE'
  private accumulatedMs = 0
  private cooldownRemaining = 0
  private playCount = 0
  private maxPlays: number
  private entryPrice = 0
  private entryDirection: Direction = 1
  private holdTimeMs = 0
  private maxHoldMs = 0
  private takeProfitThreshold = 0
  private cutLossThreshold = 0

  constructor(seed: number) {
    this.rng = createRNG(seed)
    this.maxPlays = this.pickMaxPlays()
    this.cooldownRemaining = this.pickCooldown()
  }

  update(dtMs: number, priceBuffer: number[], _matchTimeMs: number): BotAction | null {
    this.accumulatedMs += dtMs

    if (this.accumulatedMs < BOT_CONFIG.DECISION_INTERVAL_MS) {
      return null
    }

    this.accumulatedMs -= BOT_CONFIG.DECISION_INTERVAL_MS

    if (this.state === 'PLAY_OPEN') {
      this.holdTimeMs += BOT_CONFIG.DECISION_INTERVAL_MS
      return this.evaluateOpenPlay(priceBuffer)
    }

    return this.evaluateIdle(priceBuffer)
  }

  rejectEnter(): void {
    this.state = 'IDLE'
    this.playCount--
  }

  reset(seed: number): void {
    this.rng = createRNG(seed)
    this.state = 'IDLE'
    this.accumulatedMs = 0
    this.cooldownRemaining = 0
    this.playCount = 0
    this.maxPlays = this.pickMaxPlays()
    this.cooldownRemaining = this.pickCooldown()
    this.entryPrice = 0
    this.entryDirection = 1
    this.holdTimeMs = 0
    this.maxHoldMs = 0
    this.takeProfitThreshold = 0
    this.cutLossThreshold = 0
  }

  private evaluateIdle(priceBuffer: number[]): BotAction | null {
    if (this.playCount >= this.maxPlays) {
      return null
    }

    this.cooldownRemaining -= BOT_CONFIG.DECISION_INTERVAL_MS
    if (this.cooldownRemaining > 0) {
      return null
    }

    if (priceBuffer.length === 0) {
      return null
    }

    const direction = this.pickDirection(priceBuffer)
    const sizePercent = this.pickSize()

    this.state = 'PLAY_OPEN'
    this.entryPrice = priceBuffer[priceBuffer.length - 1]!
    this.entryDirection = direction
    this.holdTimeMs = 0
    this.maxHoldMs = this.pickInRange(BOT_CONFIG.HOLD_MIN_MS, BOT_CONFIG.HOLD_MAX_MS)
    this.takeProfitThreshold = this.pickInRange(
      BOT_CONFIG.TAKE_PROFIT_MIN,
      BOT_CONFIG.TAKE_PROFIT_MAX,
    )
    this.cutLossThreshold = this.pickInRange(
      BOT_CONFIG.CUT_LOSS_MIN,
      BOT_CONFIG.CUT_LOSS_MAX,
    )
    this.playCount++

    return { type: 'enter', direction, sizePercent }
  }

  private evaluateOpenPlay(priceBuffer: number[]): BotAction | null {
    // Close on max hold time (variable 5-30s)
    if (this.holdTimeMs >= this.maxHoldMs) {
      this.state = 'IDLE'
      this.cooldownRemaining = this.pickCooldown()
      return { type: 'close' }
    }

    if (priceBuffer.length === 0) {
      return null
    }

    const currentPrice = priceBuffer[priceBuffer.length - 1]!
    const priceDelta = (currentPrice - this.entryPrice) / this.entryPrice
    // Direction-aware: positive directedChange = in profit
    const directedChange = this.entryDirection * priceDelta

    if (directedChange >= this.takeProfitThreshold) {
      this.state = 'IDLE'
      this.cooldownRemaining = this.pickCooldown()
      return { type: 'close' }
    }
    if (directedChange <= -this.cutLossThreshold) {
      this.state = 'IDLE'
      this.cooldownRemaining = this.pickCooldown()
      return { type: 'close' }
    }

    return null
  }

  private pickDirection(priceBuffer: number[]): Direction {
    const trendSignal = this.analyzeTrend(priceBuffer)

    if (Math.abs(trendSignal) > BOT_CONFIG.TREND_THRESHOLD) {
      const followTrend = this.rng() < 0.7
      if (followTrend) {
        return trendSignal > 0 ? 1 : -1
      }
    }

    return this.rng() < 0.5 ? 1 : -1
  }

  private analyzeTrend(priceBuffer: number[]): number {
    const lookback = Math.min(BOT_CONFIG.TREND_LOOKBACK, priceBuffer.length)
    if (lookback < 2) return 0

    const start = priceBuffer[priceBuffer.length - lookback]!
    const end = priceBuffer[priceBuffer.length - 1]!

    if (start === 0) return 0
    return (end - start) / start
  }

  private pickSize(): number {
    const sizes = BOT_CONFIG.SIZING_WEIGHTS
    const index = Math.floor(this.rng() * sizes.length)
    return sizes[index]!
  }

  private pickCooldown(): number {
    return this.pickInRange(BOT_CONFIG.COOLDOWN_MIN_MS, BOT_CONFIG.COOLDOWN_MAX_MS)
  }

  private pickMaxPlays(): number {
    return BOT_CONFIG.MIN_PLAYS + Math.floor(this.rng() * (BOT_CONFIG.MAX_PLAYS - BOT_CONFIG.MIN_PLAYS + 1))
  }

  private pickInRange(min: number, max: number): number {
    return min + this.rng() * (max - min)
  }
}
