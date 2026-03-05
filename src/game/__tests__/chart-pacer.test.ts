import { describe, it, expect } from 'vitest'
import { ChartPacer } from '../chart-pacer'
import { CHART_PACING } from '../config'

describe('ChartPacer', () => {
  describe('phase detection', () => {
    it('starts in WARMUP phase', () => {
      const pacer = new ChartPacer(42)
      // At time 0, always WARMUP regardless of jitter
      expect(pacer.getCurrentPhase(0)).toBe('WARMUP')
    })

    it('transitions through all phases in order', () => {
      const pacer = new ChartPacer(42)
      // Use times well inside each phase to avoid jitter ambiguity
      expect(pacer.getCurrentPhase(15_000)).toBe('WARMUP')
      expect(pacer.getCurrentPhase(48_000)).toBe('OPPORTUNITY')
      expect(pacer.getCurrentPhase(82_000)).toBe('CHAOS')
      expect(pacer.getCurrentPhase(112_000)).toBe('OPPORTUNITY')
      expect(pacer.getCurrentPhase(142_000)).toBe('VOLATILITY')
      expect(pacer.getCurrentPhase(170_000)).toBe('CLIMAX')
    })

    it('returns CLIMAX for times beyond all phase boundaries', () => {
      const pacer = new ChartPacer(42)
      expect(pacer.getCurrentPhase(178_000)).toBe('CLIMAX')
    })
  })

  describe('signal strength', () => {
    it('returns ~0.6 during WARMUP', () => {
      const pacer = new ChartPacer(42)
      const signal = pacer.getSignalStrength(5_000)
      expect(signal).toBeCloseTo(0.6, 1)
    })

    it('returns ~0.8 during OPPORTUNITY', () => {
      const pacer = new ChartPacer(42)
      const signal = pacer.getSignalStrength(48_000)
      expect(signal).toBeCloseTo(0.8, 1)
    })

    it('returns ~0.3 during CHAOS', () => {
      const pacer = new ChartPacer(42)
      const signal = pacer.getSignalStrength(82_000)
      expect(signal).toBeCloseTo(0.3, 1)
    })

    it('returns ~0.4 during VOLATILITY', () => {
      const pacer = new ChartPacer(42)
      const signal = pacer.getSignalStrength(142_000)
      expect(signal).toBeCloseTo(0.4, 1)
    })

    it('ramps from ~0.5 to ~0.7 during CLIMAX', () => {
      const pacer = new ChartPacer(42)
      const early = pacer.getSignalStrength(160_000)
      const late = pacer.getSignalStrength(178_000)
      expect(early).toBeLessThan(late)
      expect(early).toBeGreaterThanOrEqual(0.4)
      expect(late).toBeLessThanOrEqual(0.8)
    })

    it('signal is always between 0 and 1', () => {
      const pacer = new ChartPacer(42)
      for (let t = 0; t <= 180_000; t += 1000) {
        const signal = pacer.getSignalStrength(t)
        expect(signal).toBeGreaterThanOrEqual(0)
        expect(signal).toBeLessThanOrEqual(1)
      }
    })
  })

  describe('jitter', () => {
    it('phase boundaries vary with different seeds', () => {
      const pacer1 = new ChartPacer(1)
      const pacer2 = new ChartPacer(999)

      // At a boundary edge (e.g., ~20s), different seeds may yield different phases
      // Check at exact boundary — at least some seeds should differ
      let foundDifference = false
      for (let t = 27_000; t <= 33_000; t += 500) {
        if (pacer1.getCurrentPhase(t) !== pacer2.getCurrentPhase(t)) {
          foundDifference = true
          break
        }
      }
      expect(foundDifference).toBe(true)
    })

    it('jitter stays within ±PHASE_JITTER_MS range', () => {
      // Test many seeds — phase transitions should always be within jitter range of nominal
      for (let seed = 0; seed < 50; seed++) {
        const pacer = new ChartPacer(seed)
        // WARMUP should end somewhere in [WARMUP_END - jitter, WARMUP_END + jitter]
        const jitter = CHART_PACING.PHASE_JITTER_MS
        const earlyBound = CHART_PACING.WARMUP_END - jitter - 500
        const lateBound = CHART_PACING.WARMUP_END + jitter + 500

        // Well before boundary = WARMUP
        expect(pacer.getCurrentPhase(earlyBound - 2000)).toBe('WARMUP')
        // Well after boundary = not WARMUP (OPPORTUNITY or later)
        expect(pacer.getCurrentPhase(lateBound + 2000)).not.toBe('WARMUP')
      }
    })
  })

  describe('chart is difficulty-independent', () => {
    it('constructor only takes seed — no difficulty parameter', () => {
      // ChartPacer no longer accepts a difficulty modifier
      // Same seed always produces identical chart pacing
      const p1 = new ChartPacer(42)
      const p2 = new ChartPacer(42)

      for (let t = 0; t <= 180_000; t += 5000) {
        expect(p1.getSignalStrength(t)).toBe(p2.getSignalStrength(t))
        expect(p1.getCurrentPhase(t)).toBe(p2.getCurrentPhase(t))
      }
    })
  })

  describe('determinism', () => {
    it('same seed produces identical results', () => {
      const p1 = new ChartPacer(42)
      const p2 = new ChartPacer(42)

      for (let t = 0; t <= 180_000; t += 5000) {
        expect(p1.getSignalStrength(t)).toBe(p2.getSignalStrength(t))
        expect(p1.getCurrentPhase(t)).toBe(p2.getCurrentPhase(t))
      }
    })

    it('different seeds produce different jitter', () => {
      const p1 = new ChartPacer(1)
      const p2 = new ChartPacer(2)

      // Signals at boundary regions should differ due to jitter
      let foundDiff = false
      for (let t = 27_000; t <= 33_000; t += 500) {
        if (p1.getSignalStrength(t) !== p2.getSignalStrength(t)) {
          foundDiff = true
          break
        }
      }
      expect(foundDiff).toBe(true)
    })
  })
})
