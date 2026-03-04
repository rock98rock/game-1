import { describe, it, expect } from 'vitest'
import { ChartGenerator } from '../chart-generator'
import { GAME_CONFIG } from '../config'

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
      expect(point.price).toBeLessThan(500) // reasonable upper bound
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
})
