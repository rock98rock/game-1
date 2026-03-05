import type { MatchHistoryEntry } from './types'
import type { BotPersonality } from './config'
import { DIFFICULTY_CONFIG } from './config'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Count consecutive wins/losses from end of history.
 * Returns positive for win streak, negative for loss streak, 0 for mixed.
 */
function getStreak(history: MatchHistoryEntry[]): number {
  if (history.length === 0) return 0
  const lastResult = history[history.length - 1]!.won
  let streak = 0
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i]!.won !== lastResult) break
    streak++
  }
  return lastResult ? streak : -streak
}

function isBlowoutStreak(history: MatchHistoryEntry[]): boolean {
  const streak = getStreak(history)
  if (streak < 3) return false
  // Check if ALL wins in the streak have margin >30%
  for (let i = history.length - 1; i >= history.length - streak; i--) {
    if (history[i]!.marginPercent <= 30) return false
  }
  return true
}

function difficultyValue(raw: number): number {
  return clamp(raw, DIFFICULTY_CONFIG.MIN_MODIFIER, DIFFICULTY_CONFIG.MAX_MODIFIER)
}

export function calculateDifficulty(history: MatchHistoryEntry[]): number {
  if (history.length === 0) return DIFFICULTY_CONFIG.FIRST_MATCH_MODIFIER

  const streak = getStreak(history)

  // Blowout detection: 3+ wins all by >30% margin
  if (isBlowoutStreak(history)) return difficultyValue(0.80)

  if (streak <= -3) return difficultyValue(0.35)
  if (streak === -2) return difficultyValue(0.45)
  if (streak >= 3) return difficultyValue(0.75)
  if (streak === 2) return difficultyValue(0.65)

  return DIFFICULTY_CONFIG.DEFAULT_MODIFIER
}

export function applyDifficulty(
  personality: BotPersonality,
  modifier: number,
): BotPersonality {
  const trendFollowRate = clamp(
    personality.trendFollowRate * (0.5 + modifier),
    0,
    0.95,
  )

  const takeProfitMax = personality.takeProfitMax * (1.5 - modifier)

  const cutLossMax = personality.cutLossMax * (0.5 + modifier)

  // Shift sizing weights: low modifier → scale down, high modifier → scale up
  const sizingScale = 0.5 + modifier
  const sizingWeights = personality.sizingWeights.map(w =>
    clamp(w * sizingScale, 0.05, 1.0),
  )

  return {
    ...personality,
    trendFollowRate,
    takeProfitMax,
    cutLossMax,
    sizingWeights,
  }
}
