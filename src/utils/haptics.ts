import { GAME_CONFIG } from '@/game/config'

const HAPTIC_DURATIONS: Record<number, number> = {
  0.25: 50,
  0.50: 100,
  1.00: 200,
}

/** Returns vibration duration in ms for a charge threshold, or undefined if not a haptic threshold */
export function getHapticDuration(threshold: number): number | undefined {
  return HAPTIC_DURATIONS[threshold]
}

/**
 * Detects if an upward threshold crossing occurred between prev and current charge percent.
 * Returns the lowest crossed threshold, or null if none.
 */
export function detectThresholdCrossing(
  prev: number,
  current: number,
): number | null {
  if (current <= prev) return null

  for (const t of GAME_CONFIG.CHARGE_THRESHOLDS) {
    if (prev < t && current >= t) return t
  }
  return null
}

/** Triggers device vibration if supported. No-op on unsupported devices. */
export function triggerHaptic(threshold: number): void {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return
  const duration = HAPTIC_DURATIONS[threshold]
  if (duration) navigator.vibrate(duration)
}
