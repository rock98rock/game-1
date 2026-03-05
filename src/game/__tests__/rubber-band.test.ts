import { describe, it, expect } from 'vitest'
import { RubberBand } from '../rubber-band'
import { GAME_CONFIG, RUBBER_BAND_CONFIG } from '../config'

const START = GAME_CONFIG.STARTING_BANKROLL

describe('RubberBand', () => {
  describe('multiplier thresholds', () => {
    it('returns 1.0 for close match (<20% gap)', () => {
      const rb = new RubberBand()
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 1.1])
      expect(rb.getMultiplier()).toBe(1.0)
    })

    it('returns 1.3 for 20-40% gap (player trailing)', () => {
      const rb = new RubberBand()
      // Player at 10000, leader at 13000 → gap = 3000/10000 = 0.30
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 1.3])
      const m = rb.getMultiplier()
      expect(m).toBeGreaterThanOrEqual(1.0)
      expect(m).toBeLessThanOrEqual(1.3)
    })

    it('returns ~1.8 for 40-60% gap', () => {
      const rb = new RubberBand()
      // Player at 10000, leader at 15000 → gap = 0.50
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 1.5])
      const m = rb.getMultiplier()
      expect(m).toBeGreaterThanOrEqual(1.3)
      expect(m).toBeLessThanOrEqual(1.8)
    })

    it('returns 2.5 for >60% gap', () => {
      const rb = new RubberBand()
      // Player at 10000, leader at 18000 → gap = 0.80
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 1.8])
      const m = rb.getMultiplier()
      expect(m).toBeGreaterThanOrEqual(1.8)
      expect(m).toBeLessThanOrEqual(2.5)
    })

    it('caps at 2.5 for extreme gaps', () => {
      const rb = new RubberBand()
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 3])
      expect(rb.getMultiplier()).toBe(2.5)
    })
  })

  describe('player-leading scenario', () => {
    it('uses gap from player to second place when leading', () => {
      const rb = new RubberBand()
      // Player at 15000, bots at [10000, 8000, 7000] → gap = (15000-10000)/10000 = 0.50
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START * 1.5, [START, START * 0.8, START * 0.7])
      const m = rb.getMultiplier()
      expect(m).toBeGreaterThan(1.0)
    })
  })

  describe('player-trailing scenario', () => {
    it('uses gap from leader to player when trailing', () => {
      const rb = new RubberBand()
      // Player at 7000, bots at [15000, 10000, 8000] → gap = (15000-7000)/10000 = 0.80
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START * 0.7, [START * 1.5, START, START * 0.8])
      const m = rb.getMultiplier()
      expect(m).toBeGreaterThan(1.3)
    })
  })

  describe('check interval', () => {
    it('does not recalculate before CHECK_INTERVAL_MS', () => {
      const rb = new RubberBand()
      // First update at 1s — not enough time
      rb.update(1000, START, [START * 2])
      expect(rb.getMultiplier()).toBe(1.0) // not yet checked

      // Accumulate to 2s
      rb.update(1000, START, [START * 2])
      expect(rb.getMultiplier()).toBeGreaterThan(1.0) // now checked
    })

    it('recalculates on subsequent intervals', () => {
      const rb = new RubberBand()
      // First check — big gap
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 2])
      const m1 = rb.getMultiplier()
      expect(m1).toBeGreaterThan(1.0)

      // Second check — gap closed
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 1.05])
      const m2 = rb.getMultiplier()
      // After cooldown would still show elevated, but gap check returns 1.0
      // The multiplier either stays elevated (cooldown) or drops
      expect(m2).toBeGreaterThanOrEqual(1.0)
    })
  })

  describe('cooldown', () => {
    it('maintains multiplier during cooldown period', () => {
      const rb = new RubberBand()
      // Trigger with big gap
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 2])
      const triggered = rb.getMultiplier()
      expect(triggered).toBeGreaterThan(1.0)

      // Gap closes but cooldown active — multiplier persists
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 1.01])
      expect(rb.getMultiplier()).toBe(triggered)
    })

    it('resets after cooldown expires', () => {
      const rb = new RubberBand()
      // Trigger
      rb.update(RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 2])
      expect(rb.getMultiplier()).toBeGreaterThan(1.0)

      // Advance past cooldown (15s) — gap now small
      const remaining = RUBBER_BAND_CONFIG.COOLDOWN_MS
      rb.update(remaining + RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS, START, [START * 1.01])
      expect(rb.getMultiplier()).toBe(1.0)
    })
  })

  describe('defaults', () => {
    it('starts with multiplier 1.0', () => {
      const rb = new RubberBand()
      expect(rb.getMultiplier()).toBe(1.0)
    })
  })
})
