import type { PlayResult, StyleBadge, MatchStats } from './types'

const ACCURACY_THRESHOLD = 0.50
const SIZE_THRESHOLD = 0.25

export function calculateStyleBadge(
  history: readonly PlayResult[],
  startingBankroll: number,
): StyleBadge {
  if (history.length === 0) {
    return 'Turtle'
  }

  const wins = history.filter((p) => p.pnl > 0).length
  const winRate = wins / history.length
  const avgSize =
    history.reduce((sum, p) => sum + p.size, 0) / history.length
  const avgSizePercent = avgSize / startingBankroll

  const highAccuracy = winRate >= ACCURACY_THRESHOLD
  const bigSize = avgSizePercent >= SIZE_THRESHOLD

  if (highAccuracy && bigSize) return 'Shark'
  if (highAccuracy && !bigSize) return 'Grinder'
  if (!highAccuracy && bigSize) return 'Degen'
  return 'Turtle'
}

export function calculateMatchStats(
  history: readonly PlayResult[],
  startingBankroll: number,
): MatchStats {
  if (history.length === 0) {
    return {
      plays: 0,
      wins: 0,
      winRate: 0,
      avgSizePercent: 0,
      bestWin: 0,
      worstLoss: 0,
      avgHoldMs: 0,
      badge: 'Turtle',
    }
  }

  const plays = history.length
  const wins = history.filter((p) => p.pnl > 0).length
  const winRate = wins / plays

  const avgSize =
    history.reduce((sum, p) => sum + p.size, 0) / plays
  const avgSizePercent = avgSize / startingBankroll

  const positivePnls = history.filter((p) => p.pnl > 0).map((p) => p.pnl)
  const negativePnls = history.filter((p) => p.pnl < 0).map((p) => p.pnl)

  const bestWin = positivePnls.length > 0 ? Math.max(...positivePnls) : 0
  const worstLoss = negativePnls.length > 0 ? Math.min(...negativePnls) : 0

  const avgHoldMs =
    history.reduce((sum, p) => sum + p.holdDurationMs, 0) / plays

  return {
    plays,
    wins,
    winRate,
    avgSizePercent,
    bestWin,
    worstLoss,
    avgHoldMs,
    badge: calculateStyleBadge(history, startingBankroll),
  }
}
