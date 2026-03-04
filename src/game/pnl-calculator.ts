import type { Direction } from './types'
import { GAME_CONFIG } from './config'

/**
 * Calculate P&L for a play.
 * Formula: direction * playSize * ((currentPrice - entryPrice) / entryPrice) * leverage
 */
export function calculatePnL(
  direction: Direction,
  playSize: number,
  entryPrice: number,
  currentPrice: number,
): number {
  return direction * playSize * ((currentPrice - entryPrice) / entryPrice) * GAME_CONFIG.PNL_LEVERAGE
}

/**
 * Settle P&L into bankroll. Floors at 0 (can't go negative).
 */
export function settlePnL(bankroll: number, pnl: number): number {
  return Math.max(0, bankroll + pnl)
}
