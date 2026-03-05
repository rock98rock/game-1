import { describe, it, expect } from 'vitest'
import { PriceLevels } from '../price-levels'
import { MARKET_STRUCTURE_CONFIG } from '../config'
import { createRNG } from '@/utils/rng'

const CONFIG = MARKET_STRUCTURE_CONFIG

function makePriceLevels(seed = 42) {
  return new PriceLevels(createRNG(seed), CONFIG)
}

describe('PriceLevels', () => {
  describe('swing detection', () => {
    it('detects swing high after 0.5% reversal', () => {
      const pl = makePriceLevels()
      // Price goes up then reverses by >0.5%
      const base = 100
      pl.update(base, 0)
      pl.update(base * 1.01, 500) // +1%
      pl.update(base * 1.015, 1000) // +1.5% (swing high candidate)
      pl.update(base * 1.008, 1500) // drops 0.7% from peak → swing confirmed

      expect(pl.getActiveLevels().length).toBeGreaterThanOrEqual(1)
    })

    it('detects swing low after 0.5% reversal', () => {
      const pl = makePriceLevels()
      const base = 100
      pl.update(base, 0)
      pl.update(base * 0.99, 500) // -1%
      pl.update(base * 0.985, 1000) // -1.5% (swing low candidate)
      pl.update(base * 0.992, 1500) // rises 0.7% from trough → swing confirmed

      expect(pl.getActiveLevels().length).toBeGreaterThanOrEqual(1)
    })

    it('does not detect swing for moves below threshold', () => {
      const pl = makePriceLevels()
      const base = 100
      pl.update(base, 0)
      pl.update(base * 1.002, 500) // +0.2%
      pl.update(base * 1.001, 1000) // tiny reversal, below threshold

      expect(pl.getActiveLevels().length).toBe(0)
    })
  })

  describe('S/R influence', () => {
    it('returns null when price is far from all levels', () => {
      const pl = makePriceLevels()
      // Create a swing high at ~101.5
      pl.update(100, 0)
      pl.update(101.5, 500)
      pl.update(100.9, 1000) // confirms swing high at 101.5

      // Price at 95 — far from 101.5
      const influence = pl.getInfluence(95)
      expect(influence).toBeNull()
    })

    it('returns influence when price is within SR_PROXIMITY of a level', () => {
      const pl = makePriceLevels()
      // Create a swing high at ~101.5
      pl.update(100, 0)
      pl.update(101.5, 500)
      pl.update(100.9, 1000) // confirms swing at ~101.5

      // Price near the swing high (within 0.3%)
      const nearPrice = 101.5 * (1 - CONFIG.SR_PROXIMITY * 0.5)
      const influence = pl.getInfluence(nearPrice)
      expect(influence).not.toBeNull()
      expect(['bounce', 'breakout', 'sfp']).toContain(influence!.type)
    })

    it('returns bounce, breakout, or sfp based on RNG', () => {
      // Run with many seeds, collect distribution
      const counts = { bounce: 0, breakout: 0, sfp: 0 }
      for (let seed = 0; seed < 200; seed++) {
        const pl = new PriceLevels(createRNG(seed), CONFIG)
        pl.update(100, 0)
        pl.update(101.5, 500)
        pl.update(100.9, 1000)

        const nearPrice = 101.5 * (1 - CONFIG.SR_PROXIMITY * 0.5)
        const influence = pl.getInfluence(nearPrice)
        if (influence) {
          counts[influence.type]++
        }
      }

      const total = counts.bounce + counts.breakout + counts.sfp
      // With 200 samples, ratios should approximately match 60/25/15
      expect(counts.bounce / total).toBeGreaterThan(0.4)
      expect(counts.bounce / total).toBeLessThan(0.8)
      expect(counts.breakout / total).toBeGreaterThan(0.1)
      expect(counts.sfp / total).toBeGreaterThan(0.05)
    })
  })

  describe('influence direction and strength', () => {
    it('bounce at swing high has direction -1 (reverses down)', () => {
      // Find a seed that gives bounce
      for (let seed = 0; seed < 100; seed++) {
        const pl = new PriceLevels(createRNG(seed), CONFIG)
        pl.update(100, 0)
        pl.update(101.5, 500)
        pl.update(100.9, 1000)

        const nearPrice = 101.5 * (1 - CONFIG.SR_PROXIMITY * 0.5)
        const influence = pl.getInfluence(nearPrice)
        if (influence?.type === 'bounce') {
          expect(influence.direction).toBe(-1)
          expect(influence.strength).toBeGreaterThan(0)
          return
        }
      }
      expect.unreachable('No bounce found in 100 seeds')
    })

    it('sfp has high reversal strength', () => {
      for (let seed = 0; seed < 200; seed++) {
        const pl = new PriceLevels(createRNG(seed), CONFIG)
        pl.update(100, 0)
        pl.update(101.5, 500)
        pl.update(100.9, 1000)

        const nearPrice = 101.5 * (1 - CONFIG.SR_PROXIMITY * 0.5)
        const influence = pl.getInfluence(nearPrice)
        if (influence?.type === 'sfp') {
          expect(influence.strength).toBe(CONFIG.SFP_REVERSAL_MULT)
          return
        }
      }
      expect.unreachable('No SFP found in 200 seeds')
    })
  })

  describe('level lifecycle', () => {
    it('levels decay after SR_DECAY_MS', () => {
      const pl = makePriceLevels()
      pl.update(100, 0)
      pl.update(101.5, 500)
      pl.update(100.9, 1000)

      const levelsBefore = pl.getActiveLevels().length
      expect(levelsBefore).toBeGreaterThan(0)

      // Gradually bring price to neutral to avoid creating new swings, then advance past decay
      pl.update(100.9, 2000)
      pl.update(100.9, 3000)
      // Jump past decay — price stays flat so no new swings
      pl.update(100.9, CONFIG.SR_DECAY_MS + 4000)
      expect(pl.getActiveLevels().length).toBe(0)
    })

    it('levels expire after max touches', () => {
      const pl = makePriceLevels()
      // Create swing high
      pl.update(100, 0)
      pl.update(101.5, 500)
      pl.update(100.9, 1000)

      // Touch the level multiple times
      const nearPrice = 101.5 * (1 - CONFIG.SR_PROXIMITY * 0.5)
      for (let i = 0; i < CONFIG.SR_MAX_TOUCHES; i++) {
        pl.getInfluence(nearPrice)
      }

      // Level should be expired
      expect(pl.getInfluence(nearPrice)).toBeNull()
    })

    it('caps at SR_MAX_LEVELS per side', () => {
      const pl = makePriceLevels()
      // Create many swing highs
      for (let i = 0; i < CONFIG.SR_MAX_LEVELS + 3; i++) {
        const base = 100 + i * 5
        const time = i * 3000
        pl.update(base, time)
        pl.update(base + 2, time + 500)
        pl.update(base + 0.5, time + 1000) // confirms swing high
      }

      const levels = pl.getActiveLevels()
      const highs = levels.filter(l => l.side === 'high')
      expect(highs.length).toBeLessThanOrEqual(CONFIG.SR_MAX_LEVELS)
    })
  })

  describe('setSFPRatio', () => {
    it('adjusts SFP probability distribution', () => {
      // Higher SFP ratio should produce more SFPs
      let defaultSfps = 0
      let highSfps = 0
      const trials = 300

      for (let seed = 0; seed < trials; seed++) {
        // Default ratio — use separate RNG seed for level creation vs influence
        const pl1 = new PriceLevels(createRNG(seed), CONFIG)
        pl1.update(100, 0); pl1.update(101.5, 500); pl1.update(100.9, 1000)
        const i1 = pl1.getInfluence(101.5 * (1 - CONFIG.SR_PROXIMITY * 0.5))
        if (i1?.type === 'sfp') defaultSfps++

        // High SFP ratio
        const pl2 = new PriceLevels(createRNG(seed), CONFIG)
        pl2.setSFPRatio(0.40)
        pl2.update(100, 0); pl2.update(101.5, 500); pl2.update(100.9, 1000)
        const i2 = pl2.getInfluence(101.5 * (1 - CONFIG.SR_PROXIMITY * 0.5))
        if (i2?.type === 'sfp') highSfps++
      }

      expect(highSfps).toBeGreaterThan(defaultSfps)
    })
  })
})
