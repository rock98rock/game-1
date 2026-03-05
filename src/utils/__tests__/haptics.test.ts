import { describe, it, expect } from 'vitest'
import { getHapticDuration, detectThresholdCrossing } from '../haptics'

describe('Haptics', () => {
  describe('getHapticDuration', () => {
    it('returns 50ms for 0.25 threshold', () => {
      expect(getHapticDuration(0.25)).toBe(50)
    })

    it('returns 100ms for 0.50 threshold', () => {
      expect(getHapticDuration(0.50)).toBe(100)
    })

    it('returns 200ms for 1.00 threshold (ALL IN)', () => {
      expect(getHapticDuration(1.00)).toBe(200)
    })

    it('returns undefined for non-threshold value', () => {
      expect(getHapticDuration(0.30)).toBeUndefined()
    })

    it('returns undefined for 0', () => {
      expect(getHapticDuration(0)).toBeUndefined()
    })
  })

  describe('detectThresholdCrossing', () => {
    it('detects crossing 0.25 threshold upward', () => {
      expect(detectThresholdCrossing(0.20, 0.30)).toBe(0.25)
    })

    it('detects crossing 0.50 threshold', () => {
      expect(detectThresholdCrossing(0.40, 0.55)).toBe(0.50)
    })

    it('detects crossing 1.00 threshold', () => {
      expect(detectThresholdCrossing(0.90, 1.00)).toBe(1.00)
    })

    it('returns null when no threshold crossed', () => {
      expect(detectThresholdCrossing(0.11, 0.15)).toBeNull()
    })

    it('returns lowest crossed threshold when jumping multiple', () => {
      // Jumping from 0.20 to 0.60 crosses both 0.25 and 0.50
      expect(detectThresholdCrossing(0.20, 0.60)).toBe(0.25)
    })

    it('does not detect downward crossing', () => {
      expect(detectThresholdCrossing(0.30, 0.20)).toBeNull()
    })

    it('detects crossing from 0 to above first threshold', () => {
      // First threshold is 0.10, not 0.25
      expect(detectThresholdCrossing(0, 0.30)).toBe(0.10)
    })

    it('returns null when both values are below all thresholds', () => {
      expect(detectThresholdCrossing(0.05, 0.08)).toBeNull()
    })

    it('detects exact landing on threshold', () => {
      expect(detectThresholdCrossing(0.20, 0.25)).toBe(0.25)
    })
  })
})
