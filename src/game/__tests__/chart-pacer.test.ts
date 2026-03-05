import { describe, it, expect } from 'vitest'
import { ChartPacer } from '../chart-pacer'
import { CHART_PACING, DIFFICULTY_CONFIG } from '../config'

describe('ChartPacer', () => {
  describe('phase detection', () => {
    it('starts in WARMUP phase', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      // At time 0, always WARMUP regardless of jitter
      expect(pacer.getCurrentPhase(0)).toBe('WARMUP')
    })

    it('transitions through all phases in order', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      // Use times well inside each phase to avoid jitter ambiguity
      expect(pacer.getCurrentPhase(10_000)).toBe('WARMUP')
      expect(pacer.getCurrentPhase(32_000)).toBe('OPPORTUNITY')
      expect(pacer.getCurrentPhase(55_000)).toBe('CHAOS')
      expect(pacer.getCurrentPhase(75_000)).toBe('OPPORTUNITY')
      expect(pacer.getCurrentPhase(95_000)).toBe('VOLATILITY')
      expect(pacer.getCurrentPhase(115_000)).toBe('CLIMAX')
    })

    it('returns CLIMAX for times beyond all phase boundaries', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      expect(pacer.getCurrentPhase(119_000)).toBe('CLIMAX')
    })
  })

  describe('signal strength', () => {
    it('returns ~0.6 during WARMUP', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      const signal = pacer.getSignalStrength(5_000)
      expect(signal).toBeCloseTo(0.6, 1)
    })

    it('returns ~0.8 during OPPORTUNITY', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      const signal = pacer.getSignalStrength(32_000)
      expect(signal).toBeCloseTo(0.8, 1)
    })

    it('returns ~0.3 during CHAOS', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      const signal = pacer.getSignalStrength(55_000)
      expect(signal).toBeCloseTo(0.3, 1)
    })

    it('returns ~0.4 during VOLATILITY', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      const signal = pacer.getSignalStrength(95_000)
      expect(signal).toBeCloseTo(0.4, 1)
    })

    it('ramps from ~0.5 to ~0.7 during CLIMAX', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      const early = pacer.getSignalStrength(106_000)
      const late = pacer.getSignalStrength(119_000)
      expect(early).toBeLessThan(late)
      expect(early).toBeGreaterThanOrEqual(0.4)
      expect(late).toBeLessThanOrEqual(0.8)
    })

    it('signal is always between 0 and 1', () => {
      const pacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      for (let t = 0; t <= 120_000; t += 1000) {
        const signal = pacer.getSignalStrength(t)
        expect(signal).toBeGreaterThanOrEqual(0)
        expect(signal).toBeLessThanOrEqual(1)
      }
    })
  })

  describe('jitter', () => {
    it('phase boundaries vary with different seeds', () => {
      const pacer1 = new ChartPacer(1, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
      const pacer2 = new ChartPacer(999, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)

      // At a boundary edge (e.g., ~20s), different seeds may yield different phases
      // Check at exact boundary — at least some seeds should differ
      let foundDifference = false
      for (let t = 17_000; t <= 23_000; t += 500) {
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
        const pacer = new ChartPacer(seed, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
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

  describe('DDA integration', () => {
    it('loss streak modifier biases signal upward', () => {
      const easyPacer = new ChartPacer(42, 0.35) // loss streak
      const normalPacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)

      // During CHAOS phase, easy pacer should have higher signal (more readable)
      const easySignal = easyPacer.getSignalStrength(55_000)
      const normalSignal = normalPacer.getSignalStrength(55_000)
      expect(easySignal).toBeGreaterThan(normalSignal)
    })

    it('win streak modifier biases signal downward', () => {
      const hardPacer = new ChartPacer(42, 0.75) // win streak
      const normalPacer = new ChartPacer(42, DIFFICULTY_CONFIG.DEFAULT_MODIFIER)

      // During OPPORTUNITY phase, hard pacer should have lower signal (less readable)
      const hardSignal = hardPacer.getSignalStrength(32_000)
      const normalSignal = normalPacer.getSignalStrength(32_000)
      expect(hardSignal).toBeLessThan(normalSignal)
    })
  })

  describe('determinism', () => {
    it('same seed + modifier produces identical results', () => {
      const p1 = new ChartPacer(42, 0.55)
      const p2 = new ChartPacer(42, 0.55)

      for (let t = 0; t <= 120_000; t += 5000) {
        expect(p1.getSignalStrength(t)).toBe(p2.getSignalStrength(t))
        expect(p1.getCurrentPhase(t)).toBe(p2.getCurrentPhase(t))
      }
    })

    it('different seeds produce different jitter', () => {
      const p1 = new ChartPacer(1, 0.55)
      const p2 = new ChartPacer(2, 0.55)

      // Signals at boundary regions should differ due to jitter
      let foundDiff = false
      for (let t = 17_000; t <= 23_000; t += 500) {
        if (p1.getSignalStrength(t) !== p2.getSignalStrength(t)) {
          foundDiff = true
          break
        }
      }
      expect(foundDiff).toBe(true)
    })
  })
})
