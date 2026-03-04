import { describe, it, expect } from 'vitest'
import { calculatePnL, settlePnL } from '../pnl-calculator'

describe('calculatePnL', () => {
  it('returns positive P&L for correct UP prediction', () => {
    // UP direction, price went up
    const pnl = calculatePnL(1, 1000, 100, 110)
    expect(pnl).toBeGreaterThan(0)
    expect(pnl).toBeCloseTo(100) // 1 * 1000 * (110 - 100) / 100 = 100
  })

  it('returns negative P&L for wrong UP prediction', () => {
    // UP direction, price went down
    const pnl = calculatePnL(1, 1000, 100, 90)
    expect(pnl).toBeLessThan(0)
    expect(pnl).toBeCloseTo(-100)
  })

  it('returns positive P&L for correct DOWN prediction', () => {
    // DOWN direction, price went down
    const pnl = calculatePnL(-1, 1000, 100, 90)
    expect(pnl).toBeGreaterThan(0)
    expect(pnl).toBeCloseTo(100)
  })

  it('returns negative P&L for wrong DOWN prediction', () => {
    // DOWN direction, price went up
    const pnl = calculatePnL(-1, 1000, 100, 110)
    expect(pnl).toBeLessThan(0)
    expect(pnl).toBeCloseTo(-100)
  })

  it('returns zero P&L for zero price movement', () => {
    const pnl = calculatePnL(1, 1000, 100, 100)
    expect(pnl).toBe(0)
  })

  it('is proportional to play size', () => {
    const pnl1 = calculatePnL(1, 1000, 100, 110)
    const pnl2 = calculatePnL(1, 2000, 100, 110)
    expect(pnl2).toBeCloseTo(pnl1 * 2)
  })

  it('handles small price movements', () => {
    const pnl = calculatePnL(1, 5000, 142.30, 142.35)
    expect(pnl).toBeGreaterThan(0)
    expect(pnl).toBeCloseTo(5000 * 0.05 / 142.30, 1)
  })
})

describe('settlePnL', () => {
  it('adds positive P&L to bankroll', () => {
    expect(settlePnL(10000, 500)).toBe(10500)
  })

  it('subtracts negative P&L from bankroll', () => {
    expect(settlePnL(10000, -500)).toBe(9500)
  })

  it('floors bankroll at 0 (cannot go negative)', () => {
    expect(settlePnL(1000, -5000)).toBe(0)
  })

  it('handles zero P&L', () => {
    expect(settlePnL(10000, 0)).toBe(10000)
  })

  it('handles zero bankroll with positive P&L', () => {
    // Edge case: bankroll is 0, shouldn't happen but handle gracefully
    expect(settlePnL(0, 100)).toBe(100)
  })
})
