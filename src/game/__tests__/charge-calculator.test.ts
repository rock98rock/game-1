import { describe, it, expect } from 'vitest'
import { calculateCharge } from '../charge-calculator'
import { GAME_CONFIG } from '../config'

describe('calculateCharge', () => {
  const bankroll = GAME_CONFIG.STARTING_BANKROLL // 10,000

  it('returns 0 threshold at 0ms (no charge)', () => {
    const result = calculateCharge(0, bankroll)
    expect(result.threshold).toBe(0)
    expect(result.absoluteSize).toBe(0)
    expect(result.percent).toBe(0)
  })

  it('returns 0 threshold for tap below minimum charge (prevents 1-frame taps)', () => {
    // 50ms = 2.5% charge — below 5% minimum
    const result = calculateCharge(50, bankroll)
    expect(result.threshold).toBe(0)
    expect(result.absoluteSize).toBe(0)
  })

  it('returns 10% threshold at minimum viable hold', () => {
    const result = calculateCharge(100, bankroll)
    expect(result.threshold).toBe(0.10)
    expect(result.percent).toBeCloseTo(5, 0) // 100/2000 = 5%
  })

  it('returns 25% threshold at ~500ms', () => {
    const result = calculateCharge(500, bankroll)
    expect(result.threshold).toBe(0.25)
    expect(result.absoluteSize).toBe(2500)
  })

  it('returns 50% threshold at ~1000ms', () => {
    const result = calculateCharge(1000, bankroll)
    expect(result.threshold).toBe(0.50)
    expect(result.absoluteSize).toBe(5000)
  })

  it('returns 100% threshold at 2000ms (all-in)', () => {
    const result = calculateCharge(2000, bankroll)
    expect(result.threshold).toBe(1.00)
    expect(result.absoluteSize).toBe(10000)
  })

  it('caps at 100% for holds beyond charge duration', () => {
    const result = calculateCharge(5000, bankroll)
    expect(result.percent).toBe(100)
    expect(result.threshold).toBe(1.00)
    expect(result.absoluteSize).toBe(10000)
  })

  it('calculates linear percent from hold duration', () => {
    // 1000ms / 2000ms = 50%
    const result = calculateCharge(1000, bankroll)
    expect(result.percent).toBeCloseTo(50, 0)
  })

  it('scales absolute size with bankroll', () => {
    const smallBankroll = 2000
    const result = calculateCharge(500, smallBankroll)
    expect(result.threshold).toBe(0.25)
    expect(result.absoluteSize).toBe(500) // 2000 * 0.25
  })

  it('snaps to correct threshold at boundaries', () => {
    // At exactly 10% charge (200ms / 2000ms = 10%)
    const at10 = calculateCharge(200, bankroll)
    expect(at10.threshold).toBe(0.10)

    // Just above 10% (201ms)
    const above10 = calculateCharge(201, bankroll)
    expect(above10.threshold).toBe(0.25)

    // At exactly 25% (500ms)
    const at25 = calculateCharge(500, bankroll)
    expect(at25.threshold).toBe(0.25)

    // Just above 25% (501ms)
    const above25 = calculateCharge(501, bankroll)
    expect(above25.threshold).toBe(0.50)

    // At exactly 50% (1000ms)
    const at50 = calculateCharge(1000, bankroll)
    expect(at50.threshold).toBe(0.50)

    // Just above 50% (1001ms)
    const above50 = calculateCharge(1001, bankroll)
    expect(above50.threshold).toBe(1.00)
  })
})
