import type { ChargeState } from './types'
import { GAME_CONFIG } from './config'

/** Minimum charge percent before first bracket activates (prevents 1-frame taps) */
const MIN_CHARGE_PERCENT = 5

/**
 * Calculate charge state from hold duration.
 * Linear charge from 0 → 100% over CHARGE_DURATION_MS.
 * Threshold snaps to the nearest bracket: 10% → 25% → 50% → 100%.
 */
export function calculateCharge(holdDurationMs: number, bankroll: number): ChargeState {
  const percent = Math.min((holdDurationMs / GAME_CONFIG.CHARGE_DURATION_MS) * 100, 100)

  let threshold: number
  if (percent < MIN_CHARGE_PERCENT) {
    threshold = 0
  } else if (percent <= 10) {
    threshold = 0.10
  } else if (percent <= 25) {
    threshold = 0.25
  } else if (percent <= 50) {
    threshold = 0.50
  } else {
    threshold = 1.00
  }

  return {
    percent,
    threshold,
    absoluteSize: bankroll * threshold,
  }
}
