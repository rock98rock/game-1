import { describe, it, expect } from 'vitest'
import { MarketStructure } from '../market-structure'
import { createRNG } from '@/utils/rng'

function makeMS(seed = 42) {
  return new MarketStructure(createRNG(seed))
}

describe('MarketStructure', () => {
  describe('initial state', () => {
    it('starts in RANGING', () => {
      const ms = makeMS()
      expect(ms.getState()).toBe('RANGING')
    })

    it('has zero momentum bias initially', () => {
      const ms = makeMS()
      expect(ms.getMomentumBias()).toBe(0)
    })

    it('is not in break of structure initially', () => {
      const ms = makeMS()
      expect(ms.isBreakOfStructure()).toBe(false)
    })
  })

  describe('uptrend detection', () => {
    it('detects UPTREND from HH + HL pattern', () => {
      const ms = makeMS()
      // Create HH/HL pattern: low→high→higher-low→higher-high
      ms.update(100, 0)
      ms.update(105, 1000)    // high
      ms.update(102, 2000)    // higher low (above 100)
      ms.update(108, 3000)    // higher high (above 105)
      ms.update(104, 4000)    // another higher low

      expect(ms.getState()).toBe('UPTREND')
    })

    it('has positive momentum bias in UPTREND', () => {
      const ms = makeMS()
      ms.update(100, 0)
      ms.update(105, 1000)
      ms.update(102, 2000)
      ms.update(108, 3000)
      ms.update(104, 4000)

      const bias = ms.getMomentumBias()
      expect(bias).toBeGreaterThan(0)
      expect(bias).toBeLessThanOrEqual(0.3)
    })
  })

  describe('downtrend detection', () => {
    it('detects DOWNTREND from LH + LL pattern', () => {
      const ms = makeMS()
      // Create LH/LL pattern: high→low→lower-high→lower-low
      ms.update(108, 0)
      ms.update(103, 1000)    // low
      ms.update(106, 2000)    // lower high (below 108)
      ms.update(100, 3000)    // lower low (below 103)
      ms.update(104, 4000)    // another lower high

      expect(ms.getState()).toBe('DOWNTREND')
    })

    it('has negative momentum bias in DOWNTREND', () => {
      const ms = makeMS()
      ms.update(108, 0)
      ms.update(103, 1000)
      ms.update(106, 2000)
      ms.update(100, 3000)
      ms.update(104, 4000)

      const bias = ms.getMomentumBias()
      expect(bias).toBeLessThan(0)
      expect(bias).toBeGreaterThanOrEqual(-0.3)
    })
  })

  describe('break of structure', () => {
    it('detects BOS when uptrend breaks below swing low', () => {
      const ms = makeMS()
      // Establish uptrend
      ms.update(100, 0)
      ms.update(105, 1000)
      ms.update(102, 2000) // swing low at 102
      ms.update(108, 3000)
      ms.update(104, 4000) // swing low at 104

      // Break below previous swing low (102)
      ms.update(101, 5000)

      expect(ms.getState()).toBe('TRANSITION')
      expect(ms.isBreakOfStructure()).toBe(true)
    })

    it('TRANSITION resolves after duration', () => {
      const ms = makeMS()
      // Establish uptrend then break
      ms.update(100, 0)
      ms.update(105, 1000)
      ms.update(102, 2000)
      ms.update(108, 3000)
      ms.update(104, 4000)
      ms.update(101, 5000) // BOS

      expect(ms.getState()).toBe('TRANSITION')

      // Advance past transition duration (~7s)
      ms.update(101, 13000) // 8s later
      expect(ms.getState()).not.toBe('TRANSITION')
      expect(ms.isBreakOfStructure()).toBe(false)
    })
  })

  describe('ranging', () => {
    it('stays RANGING when no clear HH/HL or LH/LL pattern', () => {
      const ms = makeMS()
      // Mixed pattern: higher high but lower low → neither HH+HL nor LH+LL
      ms.update(100, 0)
      ms.update(103, 1000)    // high
      ms.update(99, 2000)     // low → swing high 103, swing low 100
      ms.update(105, 3000)    // higher high → swing low 99
      ms.update(98, 4000)     // lower low → swing high 105

      // swingHighs=[103, 105] (HH), swingLows=[100, 99] (LL)
      // HH + LL = neither uptrend nor downtrend → RANGING
      expect(ms.getState()).toBe('RANGING')
    })

    it('has zero momentum bias in RANGING', () => {
      const ms = makeMS()
      expect(ms.getMomentumBias()).toBe(0)
    })
  })

  describe('reset', () => {
    it('returns to initial RANGING state', () => {
      const ms = makeMS()
      ms.update(100, 0)
      ms.update(105, 1000)
      ms.update(102, 2000)
      ms.update(108, 3000)
      ms.update(104, 4000)

      ms.reset()
      expect(ms.getState()).toBe('RANGING')
      expect(ms.getMomentumBias()).toBe(0)
      expect(ms.isBreakOfStructure()).toBe(false)
    })
  })

  describe('determinism', () => {
    it('same seed produces same results', () => {
      const ms1 = makeMS(42)
      const ms2 = makeMS(42)

      const prices = [100, 105, 102, 108, 104, 101]
      for (let i = 0; i < prices.length; i++) {
        ms1.update(prices[i]!, i * 1000)
        ms2.update(prices[i]!, i * 1000)
      }

      expect(ms1.getState()).toBe(ms2.getState())
      expect(ms1.getMomentumBias()).toBe(ms2.getMomentumBias())
      expect(ms1.isBreakOfStructure()).toBe(ms2.isBreakOfStructure())
    })
  })
})
