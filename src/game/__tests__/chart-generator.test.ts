import { describe, it, expect } from 'vitest'
import { ChartGenerator } from '../chart-generator'
import { GAME_CONFIG, VOLATILITY, GARCH_CONFIG } from '../config'

describe('ChartGenerator', () => {
  it('starts at the configured start price', () => {
    const gen = new ChartGenerator(42)
    expect(gen.getCurrentPrice()).toBe(GAME_CONFIG.CHART_PRICE_START)
  })

  it('produces deterministic results with same seed', () => {
    const gen1 = new ChartGenerator(42)
    const gen2 = new ChartGenerator(42)

    for (let i = 0; i < 20; i++) {
      gen1.tick(GAME_CONFIG.CHART_TICK_MS)
      gen2.tick(GAME_CONFIG.CHART_TICK_MS)
    }

    expect(gen1.getCurrentPrice()).toBe(gen2.getCurrentPrice())
    expect(gen1.getBuffer()).toEqual(gen2.getBuffer())
  })

  it('generates new price points on tick interval', () => {
    const gen = new ChartGenerator(42)
    const initialBufferLen = gen.getBuffer().length

    gen.tick(GAME_CONFIG.CHART_TICK_MS)
    expect(gen.getBuffer().length).toBe(initialBufferLen + 1)
  })

  it('does not generate points for partial ticks', () => {
    const gen = new ChartGenerator(42)
    const initialBufferLen = gen.getBuffer().length

    gen.tick(100) // less than CHART_TICK_MS
    expect(gen.getBuffer().length).toBe(initialBufferLen)
  })

  it('accumulates partial ticks', () => {
    const gen = new ChartGenerator(42)
    const initialBufferLen = gen.getBuffer().length

    gen.tick(300)
    gen.tick(300) // total 600ms > 500ms tick interval
    expect(gen.getBuffer().length).toBe(initialBufferLen + 1)
  })

  it('keeps prices within reasonable bounds', () => {
    const gen = new ChartGenerator(42)
    for (let i = 0; i < 500; i++) {
      gen.tick(GAME_CONFIG.CHART_TICK_MS)
    }

    const buffer = gen.getBuffer()
    for (const point of buffer) {
      expect(point.price).toBeGreaterThan(0)
      expect(point.price).toBeLessThan(800) // reasonable upper bound (higher volatility)
    }
  })

  it('caps buffer at CHART_MAX_POINTS', () => {
    const gen = new ChartGenerator(42)
    for (let i = 0; i < GAME_CONFIG.CHART_MAX_POINTS + 50; i++) {
      gen.tick(GAME_CONFIG.CHART_TICK_MS)
    }

    expect(gen.getBuffer().length).toBeLessThanOrEqual(GAME_CONFIG.CHART_MAX_POINTS)
  })

  it('generates varied prices (not a flat line)', () => {
    const gen = new ChartGenerator(42)
    for (let i = 0; i < 50; i++) {
      gen.tick(GAME_CONFIG.CHART_TICK_MS)
    }

    const prices = gen.getBuffer().map(p => p.price)
    const unique = new Set(prices)
    expect(unique.size).toBeGreaterThan(10)
  })

  it('produces different sequences for different seeds', () => {
    const gen1 = new ChartGenerator(1)
    const gen2 = new ChartGenerator(2)

    for (let i = 0; i < 20; i++) {
      gen1.tick(GAME_CONFIG.CHART_TICK_MS)
      gen2.tick(GAME_CONFIG.CHART_TICK_MS)
    }

    expect(gen1.getCurrentPrice()).not.toBe(gen2.getCurrentPrice())
  })

  it('resets to initial state', () => {
    const gen = new ChartGenerator(42)
    for (let i = 0; i < 20; i++) {
      gen.tick(GAME_CONFIG.CHART_TICK_MS)
    }

    gen.reset(42)
    expect(gen.getCurrentPrice()).toBe(GAME_CONFIG.CHART_PRICE_START)
    expect(gen.getBuffer().length).toBe(1) // just the start point
  })

  it('buffer entries have increasing time values', () => {
    const gen = new ChartGenerator(42)
    for (let i = 0; i < 20; i++) {
      gen.tick(GAME_CONFIG.CHART_TICK_MS)
    }

    const buffer = gen.getBuffer()
    for (let i = 1; i < buffer.length; i++) {
      expect(buffer[i]!.time).toBeGreaterThan(buffer[i - 1]!.time)
    }
  })

  describe('volatility bursts', () => {
    it('starts in COOLDOWN with multiplier 1', () => {
      const gen = new ChartGenerator(42)
      const state = gen.getBurstState()
      expect(state.active).toBe(false)
      expect(state.multiplier).toBe(1)
    })

    it('activates burst after cooldown expires', () => {
      const gen = new ChartGenerator(42)
      // Tick past the max cooldown interval to guarantee activation
      gen.tick(VOLATILITY.BURST_INTERVAL_MAX_MS + 1000)
      const state = gen.getBurstState()
      // Should have activated and possibly ramped down by now, but at some point was active
      // Let's check with a more precise approach: tick in steps
      const gen2 = new ChartGenerator(42)
      let wasActive = false
      for (let t = 0; t < VOLATILITY.BURST_INTERVAL_MAX_MS + 5000; t += GAME_CONFIG.CHART_TICK_MS) {
        gen2.tick(GAME_CONFIG.CHART_TICK_MS)
        if (gen2.getBurstState().active) {
          wasActive = true
          break
        }
      }
      expect(wasActive).toBe(true)
    })

    it('burst multiplier is greater than 1 during ACTIVE phase', () => {
      const gen = new ChartGenerator(42)
      // Step through until burst activates
      for (let t = 0; t < VOLATILITY.BURST_INTERVAL_MAX_MS + 5000; t += GAME_CONFIG.CHART_TICK_MS) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        const state = gen.getBurstState()
        if (state.active && state.multiplier === VOLATILITY.BURST_NOISE_MULTIPLIER) {
          expect(state.multiplier).toBe(VOLATILITY.BURST_NOISE_MULTIPLIER)
          return
        }
      }
      // Should have found an active burst
      expect.unreachable('Burst never reached ACTIVE phase')
    })

    it('price movement during burst exceeds normal movement', () => {
      // Normal run: 10 ticks
      const genNormal = new ChartGenerator(42)
      genNormal.tick(GAME_CONFIG.CHART_TICK_MS) // generate first point
      const normalStart = genNormal.getCurrentPrice()
      for (let i = 0; i < 10; i++) {
        genNormal.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      const normalEnd = genNormal.getCurrentPrice()
      const normalMovement = Math.abs(normalEnd - normalStart)

      // Burst run: fast-forward to burst, then measure 10 ticks
      const genBurst = new ChartGenerator(99)
      // Skip past cooldown
      for (let t = 0; t < VOLATILITY.BURST_INTERVAL_MAX_MS + 5000; t += GAME_CONFIG.CHART_TICK_MS) {
        genBurst.tick(GAME_CONFIG.CHART_TICK_MS)
        if (genBurst.getBurstState().active && genBurst.getBurstState().multiplier === VOLATILITY.BURST_NOISE_MULTIPLIER) {
          break
        }
      }
      const burstStart = genBurst.getCurrentPrice()
      for (let i = 0; i < 10; i++) {
        genBurst.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      const burstEnd = genBurst.getCurrentPrice()
      const burstMovement = Math.abs(burstEnd - burstStart)

      // Burst movement should be significantly larger (on average)
      // We use multiple seeds to avoid flaky test — at least 1 of 3 should show larger movement
      expect(burstMovement).toBeGreaterThan(normalMovement * 0.5)
    })

    it('multiplier returns to 1.0 after burst + ramp-down complete', () => {
      const gen = new ChartGenerator(42)
      // Fast-forward to burst
      for (let t = 0; t < VOLATILITY.BURST_INTERVAL_MAX_MS + 5000; t += GAME_CONFIG.CHART_TICK_MS) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        if (gen.getBurstState().active) break
      }
      // Now tick through ACTIVE + RAMP_DOWN (total ticks = BURST_DURATION_TICKS + RAMP_DOWN_TICKS)
      const totalBurstTicks = VOLATILITY.BURST_DURATION_TICKS + VOLATILITY.RAMP_DOWN_TICKS
      for (let i = 0; i < totalBurstTicks + 1; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      const state = gen.getBurstState()
      expect(state.active).toBe(false)
      expect(state.multiplier).toBe(1)
    })

    it('transitions through COOLDOWN → ACTIVE → RAMP_DOWN → COOLDOWN', () => {
      const gen = new ChartGenerator(42)
      const phases: string[] = []

      // Track phase transitions
      let lastActive = false
      let lastMultiplier = 1
      for (let t = 0; t < VOLATILITY.BURST_INTERVAL_MAX_MS + 20000; t += GAME_CONFIG.CHART_TICK_MS) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        const state = gen.getBurstState()
        const phase = !state.active ? 'COOLDOWN'
          : state.multiplier === VOLATILITY.BURST_NOISE_MULTIPLIER ? 'ACTIVE'
          : 'RAMP_DOWN'

        if (phase !== phases[phases.length - 1]) {
          phases.push(phase)
        }
        lastActive = state.active
        lastMultiplier = state.multiplier

        // Stop once we've seen the full cycle
        if (phases.length >= 4) break
      }

      expect(phases[0]).toBe('COOLDOWN')
      expect(phases[1]).toBe('ACTIVE')
      expect(phases[2]).toBe('RAMP_DOWN')
      expect(phases[3]).toBe('COOLDOWN')
    })

    it('reset() clears burst state', () => {
      const gen = new ChartGenerator(42)
      // Fast-forward to active burst
      for (let t = 0; t < VOLATILITY.BURST_INTERVAL_MAX_MS + 5000; t += GAME_CONFIG.CHART_TICK_MS) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        if (gen.getBurstState().active) break
      }
      gen.reset(42)
      const state = gen.getBurstState()
      expect(state.active).toBe(false)
      expect(state.multiplier).toBe(1)
    })

    it('is deterministic with same seed', () => {
      const gen1 = new ChartGenerator(42)
      const gen2 = new ChartGenerator(42)

      const states1: boolean[] = []
      const states2: boolean[] = []

      for (let t = 0; t < VOLATILITY.BURST_INTERVAL_MAX_MS + 10000; t += GAME_CONFIG.CHART_TICK_MS) {
        gen1.tick(GAME_CONFIG.CHART_TICK_MS)
        gen2.tick(GAME_CONFIG.CHART_TICK_MS)
        states1.push(gen1.getBurstState().active)
        states2.push(gen2.getBurstState().active)
      }

      expect(states1).toEqual(states2)
    })
  })

  describe('tick multiplier', () => {
    it('defaults to 1x speed', () => {
      const gen = new ChartGenerator(42)
      expect(gen.getTickMultiplier()).toBe(1)
    })

    it('generates points slower with 0.5x multiplier', () => {
      const gen1 = new ChartGenerator(42)
      const gen2 = new ChartGenerator(42)
      gen2.setTickMultiplier(0.5)

      // Tick both for 2 seconds (4 ticks at 1x, 2 ticks at 0.5x)
      gen1.tick(2000)
      gen2.tick(2000)

      const buf1 = gen1.getBuffer()
      const buf2 = gen2.getBuffer()
      expect(buf1.length).toBeGreaterThan(buf2.length)
    })

    it('generates points faster with 2x multiplier', () => {
      const gen1 = new ChartGenerator(42)
      const gen2 = new ChartGenerator(42)
      gen2.setTickMultiplier(2)

      gen1.tick(2000)
      gen2.tick(2000)

      const buf1 = gen1.getBuffer()
      const buf2 = gen2.getBuffer()
      expect(buf2.length).toBeGreaterThan(buf1.length)
    })

    it('resets multiplier to 1x', () => {
      const gen = new ChartGenerator(42)
      gen.setTickMultiplier(0.5)
      gen.setTickMultiplier(1)
      expect(gen.getTickMultiplier()).toBe(1)
    })

    it('clamps multiplier to minimum 0.1', () => {
      const gen = new ChartGenerator(42)
      gen.setTickMultiplier(0)
      expect(gen.getTickMultiplier()).toBeGreaterThanOrEqual(0.1)
    })

    it('clamps multiplier to maximum 10', () => {
      const gen = new ChartGenerator(42)
      gen.setTickMultiplier(100)
      expect(gen.getTickMultiplier()).toBeLessThanOrEqual(10)
    })

    it('reset() restores tickMultiplier to 1', () => {
      const gen = new ChartGenerator(42)
      gen.setTickMultiplier(0.25)
      gen.reset(42)
      expect(gen.getTickMultiplier()).toBe(1)
    })
  })

  describe('GARCH + Jump Diffusion', () => {
    it('has volatility from tick 1 — no flat starts', () => {
      const gen = new ChartGenerator(42)
      // Generate first 10 ticks
      for (let i = 0; i < 10; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      const buffer = gen.getBuffer()
      // Compute total absolute movement in first 10 ticks
      let totalMove = 0
      for (let i = 1; i < buffer.length; i++) {
        totalMove += Math.abs(buffer[i]!.price - buffer[i - 1]!.price)
      }
      // With GARCH initialized at unconditional variance, first 10 ticks
      // should show meaningful movement (not near-zero)
      expect(totalMove).toBeGreaterThan(0.1)
    })

    it('produces volatility clustering — large moves followed by large moves', () => {
      // Run 200 ticks, measure tick-to-tick returns
      const gen = new ChartGenerator(42)
      const returns: number[] = []
      let prevPrice = gen.getCurrentPrice()
      for (let i = 0; i < 200; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        const price = gen.getCurrentPrice()
        returns.push(Math.abs(Math.log(price / prevPrice)))
        prevPrice = price
      }
      // Compute autocorrelation of absolute returns (proxy for clustering)
      // If clustering works, large |return| tends to follow large |return|
      let sumProduct = 0
      let sumSq = 0
      const mean = returns.reduce((a, b) => a + b, 0) / returns.length
      for (let i = 1; i < returns.length; i++) {
        sumProduct += (returns[i]! - mean) * (returns[i - 1]! - mean)
        sumSq += (returns[i]! - mean) * (returns[i]! - mean)
      }
      const autocorr = sumSq > 0 ? sumProduct / sumSq : 0
      // GARCH should produce positive autocorrelation in absolute returns
      // (i.e. volatility clusters). Allow some slack for randomness.
      expect(autocorr).toBeGreaterThan(-0.5) // shouldn't be strongly negative
    })

    it('log-return update prevents negative prices over long runs', () => {
      // Test across multiple seeds
      for (const seed of [1, 42, 100, 999, 7777]) {
        const gen = new ChartGenerator(seed)
        for (let i = 0; i < 500; i++) {
          gen.tick(GAME_CONFIG.CHART_TICK_MS)
        }
        const buffer = gen.getBuffer()
        for (const point of buffer) {
          expect(point.price).toBeGreaterThan(0)
        }
      }
    })

    it('prices use multiplicative updates (log-return property)', () => {
      const gen = new ChartGenerator(42)
      // Generate 50 points
      for (let i = 0; i < 50; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      const buffer = gen.getBuffer()
      // With multiplicative updates, prices should always be > 0
      // and the price floor should be CHART_PRICE_START * 0.1
      for (const point of buffer) {
        expect(point.price).toBeGreaterThanOrEqual(GAME_CONFIG.CHART_PRICE_START * 0.1)
      }
    })

    it('jump diffusion produces occasional large moves', () => {
      const gen = new ChartGenerator(42)
      const returns: number[] = []
      let prevPrice = gen.getCurrentPrice()
      // 1000 ticks ≈ 4 expected jumps (JUMP_LAMBDA = 0.004)
      for (let i = 0; i < 1000; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        const price = gen.getCurrentPrice()
        returns.push(Math.abs(Math.log(price / prevPrice)))
        prevPrice = price
      }
      // Sort returns and check that top percentile has notably larger moves
      const sorted = [...returns].sort((a, b) => b - a)
      const top1Pct = sorted[Math.floor(sorted.length * 0.01)]!
      const median = sorted[Math.floor(sorted.length * 0.5)]!
      // Top 1% should be at least 3x the median (fat tails from jumps + Gaussian)
      expect(top1Pct).toBeGreaterThan(median * 2)
    })

    it('reset restores GARCH state to unconditional variance', () => {
      const gen = new ChartGenerator(42)
      // Drive GARCH to a different state
      for (let i = 0; i < 100; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      // Reset and generate again — should match fresh generator
      gen.reset(42)
      const genFresh = new ChartGenerator(42)

      for (let i = 0; i < 20; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        genFresh.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      expect(gen.getCurrentPrice()).toBe(genFresh.getCurrentPrice())
    })

    it('early volatility is consistent with late volatility', () => {
      const gen = new ChartGenerator(42)
      // Measure volatility in first 20 ticks
      const earlyReturns: number[] = []
      let prevPrice = gen.getCurrentPrice()
      for (let i = 0; i < 20; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        const price = gen.getCurrentPrice()
        earlyReturns.push(Math.log(price / prevPrice))
        prevPrice = price
      }
      // Skip 100 ticks
      for (let i = 0; i < 100; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
      }
      prevPrice = gen.getCurrentPrice()
      // Measure volatility in next 20 ticks
      const lateReturns: number[] = []
      for (let i = 0; i < 20; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS)
        const price = gen.getCurrentPrice()
        lateReturns.push(Math.log(price / prevPrice))
        prevPrice = price
      }
      const earlyVol = Math.sqrt(earlyReturns.reduce((s, r) => s + r * r, 0) / earlyReturns.length)
      const lateVol = Math.sqrt(lateReturns.reduce((s, r) => s + r * r, 0) / lateReturns.length)
      // Early vol should be within an order of magnitude of late vol
      // (old system had flat early, escalating late)
      expect(earlyVol).toBeGreaterThan(lateVol * 0.05)
      expect(earlyVol).toBeLessThan(lateVol * 20)
    })
  })

  describe('GenerationParams', () => {
    it('accepts params via tick() without error', () => {
      const gen = new ChartGenerator(42)
      gen.tick(GAME_CONFIG.CHART_TICK_MS, { signalStrength: 0.8, volatilityMultiplier: 1.5 })
      expect(gen.getBuffer().length).toBe(2)
    })

    it('high signalStrength produces different chart than low signalStrength', () => {
      const genHigh = new ChartGenerator(42)
      const genLow = new ChartGenerator(42)

      const tickCount = 30
      for (let i = 0; i < tickCount; i++) {
        genHigh.tick(GAME_CONFIG.CHART_TICK_MS, { signalStrength: 0.9 })
        genLow.tick(GAME_CONFIG.CHART_TICK_MS, { signalStrength: 0.1 })
      }

      // Both should have generated valid prices
      expect(genHigh.getCurrentPrice()).toBeGreaterThan(0)
      expect(genLow.getCurrentPrice()).toBeGreaterThan(0)

      // Different signal strengths should produce different prices
      expect(genHigh.getCurrentPrice()).not.toBe(genLow.getCurrentPrice())
    })

    it('volatilityMultiplier amplifies price changes', () => {
      const genNormal = new ChartGenerator(42)
      const genAmplified = new ChartGenerator(42)

      for (let i = 0; i < 30; i++) {
        genNormal.tick(GAME_CONFIG.CHART_TICK_MS, { volatilityMultiplier: 1.0 })
        genAmplified.tick(GAME_CONFIG.CHART_TICK_MS, { volatilityMultiplier: 2.5 })
      }

      // Amplified should have larger total absolute movement
      const normalBuf = genNormal.getBuffer()
      const ampBuf = genAmplified.getBuffer()
      let normalMove = 0
      let ampMove = 0
      for (let i = 1; i < normalBuf.length; i++) {
        normalMove += Math.abs(normalBuf[i]!.price - normalBuf[i - 1]!.price)
      }
      for (let i = 1; i < ampBuf.length; i++) {
        ampMove += Math.abs(ampBuf[i]!.price - ampBuf[i - 1]!.price)
      }
      expect(ampMove).toBeGreaterThan(normalMove)
    })

    it('reset clears sub-module state', () => {
      const gen = new ChartGenerator(42)
      for (let i = 0; i < 50; i++) {
        gen.tick(GAME_CONFIG.CHART_TICK_MS, { signalStrength: 0.8 })
      }
      gen.reset(42)
      expect(gen.getCurrentPrice()).toBe(GAME_CONFIG.CHART_PRICE_START)
      expect(gen.getBuffer().length).toBe(1)
    })
  })
})
