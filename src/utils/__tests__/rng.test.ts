import { describe, it, expect } from 'vitest'
import { createRNG } from '../rng'

describe('createRNG', () => {
  it('returns a function', () => {
    const rng = createRNG(42)
    expect(typeof rng).toBe('function')
  })

  it('produces deterministic sequence with same seed', () => {
    const rng1 = createRNG(42)
    const rng2 = createRNG(42)
    const seq1 = Array.from({ length: 10 }, () => rng1())
    const seq2 = Array.from({ length: 10 }, () => rng2())
    expect(seq1).toEqual(seq2)
  })

  it('produces values in [0, 1) range', () => {
    const rng = createRNG(123)
    for (let i = 0; i < 10_000; i++) {
      const value = rng()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  it('produces different sequences for different seeds', () => {
    const rng1 = createRNG(1)
    const rng2 = createRNG(2)
    const seq1 = Array.from({ length: 5 }, () => rng1())
    const seq2 = Array.from({ length: 5 }, () => rng2())
    expect(seq1).not.toEqual(seq2)
  })

  it('produces roughly uniform distribution over 10K samples', () => {
    const rng = createRNG(99)
    const buckets = new Array(10).fill(0)
    const samples = 10_000
    for (let i = 0; i < samples; i++) {
      const bucket = Math.floor(rng() * 10)
      buckets[bucket]!++
    }
    const expected = samples / 10
    for (const count of buckets) {
      // Each bucket should be within 15% of expected
      expect(count).toBeGreaterThan(expected * 0.85)
      expect(count).toBeLessThan(expected * 1.15)
    }
  })
})
