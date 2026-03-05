import { describe, it, expect } from 'vitest'
import { calculateDifficulty, applyDifficulty } from '../difficulty-manager'
import { BOT_PERSONALITIES, DIFFICULTY_CONFIG } from '../config'
import type { MatchHistoryEntry } from '../types'

function makeEntry(won: boolean, marginPercent = 10): MatchHistoryEntry {
  return { won, marginPercent, timestamp: Date.now() }
}

describe('calculateDifficulty', () => {
  it('returns FIRST_MATCH_MODIFIER for empty history', () => {
    expect(calculateDifficulty([])).toBe(DIFFICULTY_CONFIG.FIRST_MATCH_MODIFIER)
  })

  it('returns MIN_MODIFIER for 3+ loss streak', () => {
    const history = [makeEntry(false), makeEntry(false), makeEntry(false)]
    expect(calculateDifficulty(history)).toBe(DIFFICULTY_CONFIG.MIN_MODIFIER)
  })

  it('returns 0.45 for 2 loss streak', () => {
    const history = [makeEntry(true), makeEntry(false), makeEntry(false)]
    expect(calculateDifficulty(history)).toBe(0.45)
  })

  it('returns DEFAULT_MODIFIER for balanced history', () => {
    const history = [makeEntry(true), makeEntry(false), makeEntry(true), makeEntry(false)]
    expect(calculateDifficulty(history)).toBe(DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
  })

  it('returns 0.65 for 2 win streak', () => {
    const history = [makeEntry(false), makeEntry(true), makeEntry(true)]
    expect(calculateDifficulty(history)).toBe(0.65)
  })

  it('returns 0.75 for 3+ win streak', () => {
    const history = [makeEntry(true), makeEntry(true), makeEntry(true)]
    expect(calculateDifficulty(history)).toBe(0.75)
  })

  it('returns 0.80 for 3+ wins by >30% margin', () => {
    const history = [
      makeEntry(true, 35),
      makeEntry(true, 40),
      makeEntry(true, 50),
    ]
    expect(calculateDifficulty(history)).toBe(0.80)
  })

  it('blowout detection requires ALL recent wins to be >30%', () => {
    const history = [
      makeEntry(true, 35),
      makeEntry(true, 10), // not a blowout
      makeEntry(true, 50),
    ]
    // 3 win streak but not all >30%, so just 0.75
    expect(calculateDifficulty(history)).toBe(0.75)
  })

  it('handles single win', () => {
    const history = [makeEntry(true)]
    expect(calculateDifficulty(history)).toBe(DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
  })

  it('handles single loss', () => {
    const history = [makeEntry(false)]
    expect(calculateDifficulty(history)).toBe(DIFFICULTY_CONFIG.DEFAULT_MODIFIER)
  })

  it('only looks at most recent entries for streak', () => {
    // Old losses followed by recent wins
    const history = [
      makeEntry(false), makeEntry(false), makeEntry(false),
      makeEntry(true), makeEntry(true), makeEntry(true),
    ]
    expect(calculateDifficulty(history)).toBe(0.75)
  })
})

describe('applyDifficulty', () => {
  const ace = BOT_PERSONALITIES[0]!

  it('returns a new object (immutable)', () => {
    const result = applyDifficulty(ace, 0.55)
    expect(result).not.toBe(ace)
    expect(result.name).toBe(ace.name)
    expect(result.color).toBe(ace.color)
  })

  it('adjusts trendFollowRate based on modifier', () => {
    const easy = applyDifficulty(ace, 0.35)
    const hard = applyDifficulty(ace, 0.75)
    expect(easy.trendFollowRate).toBeLessThan(hard.trendFollowRate)
  })

  it('caps trendFollowRate at 0.95', () => {
    // Sage has trendFollowRate 0.85 — at high modifier should cap
    const sage = BOT_PERSONALITIES[1]!
    const hard = applyDifficulty(sage, 0.80)
    expect(hard.trendFollowRate).toBeLessThanOrEqual(0.95)
  })

  it('adjusts takeProfitMax — lower modifier = holds too long', () => {
    const easy = applyDifficulty(ace, 0.35)
    const hard = applyDifficulty(ace, 0.75)
    // Low modifier → higher takeProfitMax (holds longer, gives back profit)
    expect(easy.takeProfitMax).toBeGreaterThan(hard.takeProfitMax)
  })

  it('adjusts cutLossMax — lower modifier = cuts too early', () => {
    const easy = applyDifficulty(ace, 0.35)
    const hard = applyDifficulty(ace, 0.75)
    // Low modifier → lower cutLossMax (cuts early, misses recoveries)
    expect(easy.cutLossMax).toBeLessThan(hard.cutLossMax)
  })

  it('shifts sizing weights toward smaller at low modifier', () => {
    const easy = applyDifficulty(ace, 0.35)
    const hard = applyDifficulty(ace, 0.75)
    // Easy bot should have lower average sizing weight
    const avgEasy = easy.sizingWeights.reduce((a, b) => a + b, 0) / easy.sizingWeights.length
    const avgHard = hard.sizingWeights.reduce((a, b) => a + b, 0) / hard.sizingWeights.length
    expect(avgEasy).toBeLessThan(avgHard)
  })

  it('preserves unchanged fields', () => {
    const result = applyDifficulty(ace, 0.55)
    expect(result.holdMinMs).toBe(ace.holdMinMs)
    expect(result.holdMaxMs).toBe(ace.holdMaxMs)
    expect(result.cooldownMinMs).toBe(ace.cooldownMinMs)
    expect(result.cooldownMaxMs).toBe(ace.cooldownMaxMs)
    expect(result.minPlays).toBe(ace.minPlays)
    expect(result.maxPlays).toBe(ace.maxPlays)
    expect(result.takeProfitMin).toBe(ace.takeProfitMin)
    expect(result.cutLossMin).toBe(ace.cutLossMin)
  })

  it('works for all three bot personalities', () => {
    for (const personality of BOT_PERSONALITIES) {
      const result = applyDifficulty(personality, 0.55)
      expect(result.name).toBe(personality.name)
      expect(result.trendFollowRate).toBeGreaterThan(0)
      expect(result.trendFollowRate).toBeLessThanOrEqual(0.95)
      expect(result.takeProfitMax).toBeGreaterThan(0)
      expect(result.cutLossMax).toBeGreaterThan(0)
    }
  })
})
