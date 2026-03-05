import type { BotAIAction, Direction, PlayMode } from '../game/types'
import type { BotPersonality } from '../game/config'
import { BOT_CONFIG } from '../game/config'
import { createRNG } from '../utils/rng'

type BotInternalState = 'IDLE' | 'PLAY_OPEN'

export class BotAI {
  private rng: () => number
  private personality: BotPersonality
  private mode: PlayMode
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

  constructor(seed: number, personality: BotPersonality, mode: PlayMode = 'ONE_SHOT') {
    this.rng = createRNG(seed)
    this.personality = personality
    this.mode = mode
    this.maxPlays = this.pickMaxPlays()
    this.cooldownRemaining = this.pickCooldown()
  }

  update(dtMs: number, priceBuffer: number[], _matchTimeMs: number): BotAIAction | null {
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
    this.cooldownRemaining = this.personality.cooldownMinMs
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

  private evaluateIdle(priceBuffer: number[]): BotAIAction | null {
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
    this.maxHoldMs = this.pickInRange(this.personality.holdMinMs, this.personality.holdMaxMs)
    this.takeProfitThreshold = this.pickInRange(
      this.personality.takeProfitMin,
      this.personality.takeProfitMax,
    )
    this.cutLossThreshold = this.pickInRange(
      this.personality.cutLossMin,
      this.personality.cutLossMax,
    )
    this.playCount++

    return { type: 'enter', direction, sizePercent }
  }

  private evaluateOpenPlay(priceBuffer: number[]): BotAIAction | null {
    if (priceBuffer.length === 0) {
      return null
    }

    const currentPrice = priceBuffer[priceBuffer.length - 1]!
    const priceDelta = (currentPrice - this.entryPrice) / this.entryPrice
    const directedChange = this.entryDirection * priceDelta

    // Max hold reached — close, but if profitable let it ride a bit longer
    if (this.holdTimeMs >= this.maxHoldMs) {
      if (directedChange <= 0 || this.holdTimeMs >= this.maxHoldMs * 1.5) {
        this.state = 'IDLE'
        this.cooldownRemaining = this.pickCooldown()
        return { type: 'close' }
      }
    }

    if (directedChange >= this.takeProfitThreshold) {
      // In TRADER mode, consider partial close instead of full close
      if (this.mode === 'TRADER' && this.rng() < this.personality.partialCloseRate) {
        const percent = this.pickPartialClosePercent()
        return { type: 'partial_close', percent }
      }
      this.state = 'IDLE'
      this.cooldownRemaining = this.pickCooldown()
      return { type: 'close' }
    }
    if (directedChange <= -this.cutLossThreshold) {
      this.state = 'IDLE'
      this.cooldownRemaining = this.pickCooldown()
      return { type: 'close' }
    }

    // In TRADER mode, consider adding on when profitable
    if (this.mode === 'TRADER' && directedChange > 0 && this.rng() < this.personality.addonRate) {
      const sizePercent = this.pickAddonSize()
      return { type: 'addon', sizePercent }
    }

    return null
  }

  private pickAddonSize(): number {
    const sizes = this.personality.addonSizingWeights
    const index = Math.floor(this.rng() * sizes.length)
    return sizes[index]!
  }

  private static readonly PARTIAL_CLOSE_OPTIONS = [0.25, 0.50, 0.75] as const

  private pickPartialClosePercent(): number {
    // Close 25%, 50%, or 75% — never 100% (that's a full close)
    const index = Math.floor(this.rng() * BotAI.PARTIAL_CLOSE_OPTIONS.length)
    return BotAI.PARTIAL_CLOSE_OPTIONS[index]!
  }

  private pickDirection(priceBuffer: number[]): Direction {
    const trendSignal = this.analyzeTrend(priceBuffer)

    if (Math.abs(trendSignal) > BOT_CONFIG.TREND_THRESHOLD) {
      const followTrend = this.rng() < this.personality.trendFollowRate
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
    const sizes = this.personality.sizingWeights
    const index = Math.floor(this.rng() * sizes.length)
    return sizes[index]!
  }

  private pickCooldown(): number {
    return this.pickInRange(this.personality.cooldownMinMs, this.personality.cooldownMaxMs)
  }

  private pickMaxPlays(): number {
    return this.personality.minPlays + Math.floor(this.rng() * (this.personality.maxPlays - this.personality.minPlays + 1))
  }

  private pickInRange(min: number, max: number): number {
    return min + this.rng() * (max - min)
  }
}
