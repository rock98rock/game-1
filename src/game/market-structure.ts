import { MARKET_STRUCTURE_CONFIG } from './config'

export type TrendState = 'UPTREND' | 'DOWNTREND' | 'RANGING' | 'TRANSITION'

const SWING_THRESHOLD = MARKET_STRUCTURE_CONFIG.SWING_THRESHOLD

export class MarketStructure {
  private readonly rng: () => number
  private state: TrendState = 'RANGING'

  // Swing tracking
  private swingHighs: number[] = []
  private swingLows: number[] = []
  private runningHigh = -Infinity
  private runningLow = Infinity
  private initialized = false

  // Transition timer
  private transitionStartTime = 0
  private lastTime = 0

  // Momentum
  private bias = 0

  constructor(rng: () => number) {
    this.rng = rng
  }

  update(price: number, time: number): void {
    this.lastTime = time

    // Handle TRANSITION timeout — but continue tracking price below
    if (this.state === 'TRANSITION') {
      if (time - this.transitionStartTime >= MARKET_STRUCTURE_CONFIG.TRANSITION_DURATION_MS) {
        this.state = 'RANGING'
        this.bias = 0
        this.swingHighs = []
        this.swingLows = []
      }
    }

    if (!this.initialized) {
      this.runningHigh = price
      this.runningLow = price
      this.initialized = true
      return
    }

    // Track running extremes
    if (price > this.runningHigh) this.runningHigh = price
    if (price < this.runningLow) this.runningLow = price

    // Detect swing high: price dropped >threshold from running high
    const dropFromHigh = (this.runningHigh - price) / this.runningHigh
    if (dropFromHigh >= SWING_THRESHOLD) {
      this.swingHighs.push(this.runningHigh)
      if (this.swingHighs.length > 4) this.swingHighs.shift()
      this.runningHigh = price
    }

    // Detect swing low: price rose >threshold from running low
    const riseFromLow = (price - this.runningLow) / this.runningLow
    if (riseFromLow >= SWING_THRESHOLD) {
      this.swingLows.push(this.runningLow)
      if (this.swingLows.length > 4) this.swingLows.shift()
      this.runningLow = price
    }

    // Check for BOS in uptrend: price breaks below most recent swing low
    if (this.state === 'UPTREND' && this.swingLows.length >= 1) {
      const lastLow = this.swingLows[this.swingLows.length - 1]!
      if (price < lastLow) {
        this.enterTransition(time)
        return
      }
    }

    // Check for BOS in downtrend: price breaks above most recent swing high
    if (this.state === 'DOWNTREND' && this.swingHighs.length >= 1) {
      const lastHigh = this.swingHighs[this.swingHighs.length - 1]!
      if (price > lastHigh) {
        this.enterTransition(time)
        return
      }
    }

    // Classify trend from swing structure
    this.classifyTrend()
  }

  getState(): TrendState {
    return this.state
  }

  getMomentumBias(): number {
    return this.bias
  }

  isBreakOfStructure(): boolean {
    return this.state === 'TRANSITION'
  }

  reset(): void {
    this.state = 'RANGING'
    this.swingHighs = []
    this.swingLows = []
    this.runningHigh = -Infinity
    this.runningLow = Infinity
    this.initialized = false
    this.transitionStartTime = 0
    this.lastTime = 0
    this.bias = 0
  }

  private enterTransition(time: number): void {
    this.state = 'TRANSITION'
    this.transitionStartTime = time
    this.bias = 0
  }

  private classifyTrend(): void {
    if (this.swingHighs.length < 2 || this.swingLows.length < 2) {
      this.state = 'RANGING'
      this.bias = 0
      return
    }

    const lastHigh = this.swingHighs[this.swingHighs.length - 1]!
    const prevHigh = this.swingHighs[this.swingHighs.length - 2]!
    const lastLow = this.swingLows[this.swingLows.length - 1]!
    const prevLow = this.swingLows[this.swingLows.length - 2]!

    const higherHigh = lastHigh > prevHigh
    const higherLow = lastLow > prevLow
    const lowerHigh = lastHigh < prevHigh
    const lowerLow = lastLow < prevLow

    if (higherHigh && higherLow) {
      this.state = 'UPTREND'
      // Bias between MOMENTUM_BIAS_MIN and MAX
      const { MOMENTUM_BIAS_MIN, MOMENTUM_BIAS_MAX } = MARKET_STRUCTURE_CONFIG
      this.bias = MOMENTUM_BIAS_MIN + this.rng() * (MOMENTUM_BIAS_MAX - MOMENTUM_BIAS_MIN)
    } else if (lowerHigh && lowerLow) {
      this.state = 'DOWNTREND'
      const { MOMENTUM_BIAS_MIN, MOMENTUM_BIAS_MAX } = MARKET_STRUCTURE_CONFIG
      this.bias = -(MOMENTUM_BIAS_MIN + this.rng() * (MOMENTUM_BIAS_MAX - MOMENTUM_BIAS_MIN))
    } else {
      this.state = 'RANGING'
      this.bias = 0
    }
  }
}
