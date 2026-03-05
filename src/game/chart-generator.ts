import type { PricePoint } from './types'
import { GAME_CONFIG, VOLATILITY, MARKET_STRUCTURE_CONFIG, GARCH_CONFIG } from './config'
import { createRNG } from '@/utils/rng'
import { PriceLevels } from './price-levels'
import { MarketStructure } from './market-structure'

type BurstPhase = 'COOLDOWN' | 'ACTIVE' | 'RAMP_DOWN'

export interface BurstState {
  readonly active: boolean
  readonly multiplier: number
}

export interface GenerationParams {
  readonly signalStrength?: number       // 0-1, from ChartPacer
  readonly volatilityMultiplier?: number // 1-2.5, from RubberBand
}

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
  private tickMultiplier = 1

  // Burst state machine
  private burstPhase: BurstPhase = 'COOLDOWN'
  private burstCooldownMs = 0
  private burstCooldownTarget = 0
  private burstTicksRemaining = 0
  private burstRampRemaining = 0
  private _burstStateCache = { active: false, multiplier: 1 }

  // Cached read buffer — rebuilt only when new point is generated
  private _cachedBuffer: PricePoint[] = []
  private _bufferDirty = true

  // Phase 4: Realistic patterns (internal ownership)
  private priceLevels: PriceLevels
  private marketStructure: MarketStructure
  // GARCH(1,1) state — initialized at unconditional variance
  private sigma2 = GARCH_CONFIG.OMEGA / (1 - GARCH_CONFIG.ALPHA - GARCH_CONFIG.BETA)
  private lastReturn = 0

  // SFP reversal override
  private sfpTicksRemaining = 0
  private sfpDirection: 1 | -1 = 1
  private sfpStrength = 0

  constructor(seed: number) {
    if (GARCH_CONFIG.ALPHA + GARCH_CONFIG.BETA >= 1) {
      throw new Error('GARCH config invalid: ALPHA + BETA must be < 1')
    }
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
    this.burstCooldownTarget = this.randomBurstInterval()
    this.priceLevels = new PriceLevels(createRNG(seed + 1000), MARKET_STRUCTURE_CONFIG)
    this.marketStructure = new MarketStructure(createRNG(seed + 2000))
  }

  tick(deltaMs: number, params?: GenerationParams): void {
    this.elapsed += deltaMs * this.tickMultiplier

    // Advance burst cooldown timer (uses real elapsed, not tick-based)
    if (this.burstPhase === 'COOLDOWN') {
      this.burstCooldownMs += deltaMs * this.tickMultiplier
      if (this.burstCooldownMs >= this.burstCooldownTarget) {
        this.burstPhase = 'ACTIVE'
        this.burstTicksRemaining = VOLATILITY.BURST_DURATION_TICKS
      }
    }

    while (this.elapsed >= GAME_CONFIG.CHART_TICK_MS) {
      this.elapsed -= GAME_CONFIG.CHART_TICK_MS
      this.time += GAME_CONFIG.CHART_TICK_MS
      this.generatePoint(params)
      this.advanceBurstTicks()
    }
  }

  setTickMultiplier(factor: number): void {
    this.tickMultiplier = Math.max(0.1, Math.min(factor, 10))
  }

  getTickMultiplier(): number {
    return this.tickMultiplier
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

  getBurstState(): BurstState {
    if (this.burstPhase === 'ACTIVE') {
      this._burstStateCache.active = true
      this._burstStateCache.multiplier = VOLATILITY.BURST_NOISE_MULTIPLIER
    } else if (this.burstPhase === 'RAMP_DOWN') {
      const progress = this.burstRampRemaining / VOLATILITY.RAMP_DOWN_TICKS
      this._burstStateCache.active = true
      this._burstStateCache.multiplier = 1 + (VOLATILITY.BURST_NOISE_MULTIPLIER - 1) * progress
    } else {
      this._burstStateCache.active = false
      this._burstStateCache.multiplier = 1
    }
    return this._burstStateCache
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
    this.tickMultiplier = 1
    this.burstPhase = 'COOLDOWN'
    this.burstCooldownMs = 0
    this.burstCooldownTarget = this.randomBurstInterval()
    this.burstTicksRemaining = 0
    this.burstRampRemaining = 0
    this._bufferDirty = true
    this._cachedBuffer.length = 0
    this.priceLevels = new PriceLevels(createRNG(seed + 1000), MARKET_STRUCTURE_CONFIG)
    this.marketStructure = new MarketStructure(createRNG(seed + 2000))
    this.sigma2 = GARCH_CONFIG.OMEGA / (1 - GARCH_CONFIG.ALPHA - GARCH_CONFIG.BETA)
    this.lastReturn = 0
    this.sfpTicksRemaining = 0
  }

  /** Box-Muller transform: two uniform → one Gaussian N(0,1) */
  private boxMuller(): number {
    const u1 = this.rng()
    const u2 = this.rng()
    return Math.sqrt(-2 * Math.log(u1 + 1e-10)) * Math.cos(2 * Math.PI * u2)
  }

  private generatePoint(params?: GenerationParams): void {
    const prevPrice = this.getCurrentPrice()
    const { multiplier: burstMultiplier } = this.getBurstState()

    // Read external params with defaults
    const signalStrength = params?.signalStrength ?? 0.5
    const volatilityMultiplier = params?.volatilityMultiplier ?? 1.0

    // === GARCH(1,1) variance update ===
    this.sigma2 = GARCH_CONFIG.OMEGA
      + GARCH_CONFIG.ALPHA * this.lastReturn * this.lastReturn
      + GARCH_CONFIG.BETA * this.sigma2
    const sigma = Math.sqrt(this.sigma2)

    // === Box-Muller Gaussian noise ===
    const z = this.boxMuller()

    // === Poisson jump diffusion ===
    let jump = 0
    if (this.rng() < GARCH_CONFIG.JUMP_LAMBDA) {
      jump = GARCH_CONFIG.JUMP_MEAN + GARCH_CONFIG.JUMP_VOL * this.boxMuller()
    }

    // Signal strength modulates noise vs momentum balance
    const momDecay = GARCH_CONFIG.MOMENTUM_DECAY + signalStrength * 0.04  // 0.92-0.96
    const noiseWeight = VOLATILITY.NOISE_WEIGHT - signalStrength * 0.2    // 0.85-0.65

    // Update sub-modules
    this.priceLevels.update(prevPrice, this.time)
    const prevTrendState = this.marketStructure.getState()
    this.marketStructure.update(prevPrice, this.time)

    // Detect fresh break-of-structure (just transitioned to TRANSITION)
    const bosJustFired = prevTrendState !== 'TRANSITION' && this.marketStructure.isBreakOfStructure()

    // MarketStructure momentum bias (directional drift)
    const trendBias = this.marketStructure.getMomentumBias()

    // Mean reversion — OU pull in log space
    const logPriceGap = Math.log(prevPrice / GAME_CONFIG.CHART_PRICE_START)
    const ouPull = -logPriceGap * GARCH_CONFIG.MEAN_REV_SPEED

    // Momentum = slow directional drift (in log-return space)
    const momentumMult = this.burstPhase === 'ACTIVE'
      ? VOLATILITY.BURST_MOMENTUM_MULTIPLIER
      : this.burstPhase === 'RAMP_DOWN' ? burstMultiplier : 1
    this.momentum = this.momentum * momDecay
      + z * sigma * GARCH_CONFIG.MOMENTUM_SCALE * momentumMult
      + trendBias * sigma * 0.1
      + ouPull
    if (this.momentum > VOLATILITY.MOMENTUM_CAP) this.momentum = VOLATILITY.MOMENTUM_CAP
    if (this.momentum < -VOLATILITY.MOMENTUM_CAP) this.momentum = -VOLATILITY.MOMENTUM_CAP

    // Core log return: GARCH noise + momentum + jump
    let logReturn = sigma * z * noiseWeight * burstMultiplier
      + this.momentum * VOLATILITY.MOMENTUM_WEIGHT
      + jump

    // BOS impulse — sharp spike when trend breaks
    if (bosJustFired) {
      const impulseDir = this.momentum >= 0 ? -1 : 1  // reversal direction
      logReturn += impulseDir * sigma * VOLATILITY.BOS_IMPULSE
    }

    // SFP reversal override — temporary strong momentum in direction
    if (this.sfpTicksRemaining > 0) {
      logReturn += this.sfpDirection * this.sfpStrength * sigma * 0.4
      this.sfpTicksRemaining--
    }

    // PriceLevels influence — bounce/breakout/SFP can override direction
    const influence = this.priceLevels.getInfluence(prevPrice)
    if (influence) {
      if (influence.type === 'bounce' || influence.type === 'breakout') {
        this.momentum = influence.direction * Math.abs(this.momentum) * influence.strength
      } else if (influence.type === 'sfp') {
        this.sfpTicksRemaining = MARKET_STRUCTURE_CONFIG.SFP_REVERSAL_TICKS
        this.sfpDirection = influence.direction
        this.sfpStrength = influence.strength
        this.momentum = influence.direction * Math.abs(this.momentum) * influence.strength
      }
    }

    // Store pre-multiplier return for GARCH — volatilityMultiplier is external
    this.lastReturn = logReturn

    // RubberBand volatility multiplier (applied after GARCH feedback captured)
    logReturn *= volatilityMultiplier

    // Log-return price update — naturally prevents negative prices
    const newPrice = Math.max(
      GAME_CONFIG.CHART_PRICE_START * 0.1,
      prevPrice * Math.exp(logReturn),
    )

    // Mutate preallocated slot — no object allocation
    const slot = this.buffer[this.writeIndex]!
    slot.time = this.time
    slot.price = newPrice

    this.writeIndex = (this.writeIndex + 1) % GAME_CONFIG.CHART_MAX_POINTS
    this.count = Math.min(this.count + 1, GAME_CONFIG.CHART_MAX_POINTS)
    this._bufferDirty = true
  }

  private advanceBurstTicks(): void {
    if (this.burstPhase === 'ACTIVE') {
      this.burstTicksRemaining--
      if (this.burstTicksRemaining <= 0) {
        this.burstPhase = 'RAMP_DOWN'
        this.burstRampRemaining = VOLATILITY.RAMP_DOWN_TICKS
      }
    } else if (this.burstPhase === 'RAMP_DOWN') {
      this.burstRampRemaining--
      if (this.burstRampRemaining <= 0) {
        this.burstPhase = 'COOLDOWN'
        this.burstCooldownMs = 0
        this.burstCooldownTarget = this.randomBurstInterval()
      }
    }
  }

  private randomBurstInterval(): number {
    return VOLATILITY.BURST_INTERVAL_MIN_MS +
      this.rng() * (VOLATILITY.BURST_INTERVAL_MAX_MS - VOLATILITY.BURST_INTERVAL_MIN_MS)
  }
}
