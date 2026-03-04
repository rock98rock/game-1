import { describe, it, expect } from 'vitest'
import { calculateStyleBadge, calculateMatchStats } from '../style-badge'
import type { PlayResult } from '../types'
import { GAME_CONFIG } from '../config'

const STARTING = GAME_CONFIG.STARTING_BANKROLL

function makePlay(overrides: Partial<PlayResult> = {}): PlayResult {
  return {
    direction: 1,
    size: 2500,
    entryPrice: 100,
    exitPrice: 110,
    pnl: 250,
    holdDurationMs: 5000,
    ...overrides,
  }
}

describe('calculateStyleBadge', () => {
  it('returns Turtle for 0 plays', () => {
    expect(calculateStyleBadge([], STARTING)).toBe('Turtle')
  })

  it('returns Shark for high accuracy + big avg size', () => {
    const history: PlayResult[] = [
      makePlay({ size: 3000, pnl: 300 }),
      makePlay({ size: 2500, pnl: 200 }),
    ]
    // avg size = 2750, 2750/10000 = 27.5% >= 25%
    // win rate = 2/2 = 100% >= 50%
    expect(calculateStyleBadge(history, STARTING)).toBe('Shark')
  })

  it('returns Grinder for high accuracy + small avg size', () => {
    const history: PlayResult[] = [
      makePlay({ size: 1000, pnl: 100 }),
      makePlay({ size: 1500, pnl: 50 }),
      makePlay({ size: 1200, pnl: 80 }),
    ]
    // avg size = 1233, 1233/10000 = 12.3% < 25%
    // win rate = 3/3 = 100% >= 50%
    expect(calculateStyleBadge(history, STARTING)).toBe('Grinder')
  })

  it('returns Degen for low accuracy + big avg size', () => {
    const history: PlayResult[] = [
      makePlay({ size: 5000, pnl: -500 }),
      makePlay({ size: 4000, pnl: -400 }),
      makePlay({ size: 3000, pnl: 300 }),
    ]
    // avg size = 4000, 4000/10000 = 40% >= 25%
    // win rate = 1/3 = 33% < 50%
    expect(calculateStyleBadge(history, STARTING)).toBe('Degen')
  })

  it('returns Turtle for low accuracy + small avg size', () => {
    const history: PlayResult[] = [
      makePlay({ size: 1000, pnl: -100 }),
      makePlay({ size: 500, pnl: -50 }),
      makePlay({ size: 800, pnl: 20 }),
    ]
    // avg size = 766, 766/10000 = 7.7% < 25%
    // win rate = 1/3 = 33% < 50%
    expect(calculateStyleBadge(history, STARTING)).toBe('Turtle')
  })

  it('treats exactly 50% accuracy as high', () => {
    const history: PlayResult[] = [
      makePlay({ size: 3000, pnl: 300 }),
      makePlay({ size: 3000, pnl: -300 }),
    ]
    // win rate = 1/2 = 50% (boundary)
    // avg size = 3000/10000 = 30% >= 25%
    expect(calculateStyleBadge(history, STARTING)).toBe('Shark')
  })

  it('treats exactly 25% avg size as big', () => {
    const history: PlayResult[] = [
      makePlay({ size: 2500, pnl: 250 }),
      makePlay({ size: 2500, pnl: 200 }),
    ]
    // avg size = 2500/10000 = 25% (boundary)
    // win rate = 2/2 = 100% >= 50%
    expect(calculateStyleBadge(history, STARTING)).toBe('Shark')
  })

  it('treats zero pnl as a loss (not > 0)', () => {
    const history: PlayResult[] = [
      makePlay({ size: 3000, pnl: 0 }),
      makePlay({ size: 3000, pnl: 300 }),
    ]
    // win rate = 1/2 = 50% (zero pnl is NOT a win)
    expect(calculateStyleBadge(history, STARTING)).toBe('Shark')
  })

  it('single winning big play → Shark', () => {
    const history: PlayResult[] = [
      makePlay({ size: 5000, pnl: 500 }),
    ]
    expect(calculateStyleBadge(history, STARTING)).toBe('Shark')
  })

  it('single losing small play → Turtle', () => {
    const history: PlayResult[] = [
      makePlay({ size: 1000, pnl: -100 }),
    ]
    expect(calculateStyleBadge(history, STARTING)).toBe('Turtle')
  })
})

describe('calculateMatchStats', () => {
  it('returns zeroed stats with Turtle badge for empty history', () => {
    const stats = calculateMatchStats([], STARTING)
    expect(stats.plays).toBe(0)
    expect(stats.wins).toBe(0)
    expect(stats.winRate).toBe(0)
    expect(stats.avgSizePercent).toBe(0)
    expect(stats.bestWin).toBe(0)
    expect(stats.worstLoss).toBe(0)
    expect(stats.avgHoldMs).toBe(0)
    expect(stats.badge).toBe('Turtle')
  })

  it('counts plays and wins correctly', () => {
    const history: PlayResult[] = [
      makePlay({ pnl: 100 }),
      makePlay({ pnl: -50 }),
      makePlay({ pnl: 200 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.plays).toBe(3)
    expect(stats.wins).toBe(2)
  })

  it('calculates win rate correctly', () => {
    const history: PlayResult[] = [
      makePlay({ pnl: 100 }),
      makePlay({ pnl: -50 }),
      makePlay({ pnl: 200 }),
      makePlay({ pnl: -30 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.winRate).toBeCloseTo(0.5)
  })

  it('calculates avgSizePercent relative to starting bankroll', () => {
    const history: PlayResult[] = [
      makePlay({ size: 2000 }),
      makePlay({ size: 3000 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    // avg size = 2500, 2500/10000 = 0.25
    expect(stats.avgSizePercent).toBeCloseTo(0.25)
  })

  it('identifies best win as max positive pnl', () => {
    const history: PlayResult[] = [
      makePlay({ pnl: 100 }),
      makePlay({ pnl: 500 }),
      makePlay({ pnl: -200 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.bestWin).toBe(500)
  })

  it('returns 0 for best win when all losses', () => {
    const history: PlayResult[] = [
      makePlay({ pnl: -100 }),
      makePlay({ pnl: -200 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.bestWin).toBe(0)
  })

  it('identifies worst loss as min negative pnl', () => {
    const history: PlayResult[] = [
      makePlay({ pnl: 100 }),
      makePlay({ pnl: -500 }),
      makePlay({ pnl: -200 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.worstLoss).toBe(-500)
  })

  it('returns 0 for worst loss when all wins', () => {
    const history: PlayResult[] = [
      makePlay({ pnl: 100 }),
      makePlay({ pnl: 200 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.worstLoss).toBe(0)
  })

  it('calculates avg hold duration in ms', () => {
    const history: PlayResult[] = [
      makePlay({ holdDurationMs: 3000 }),
      makePlay({ holdDurationMs: 7000 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.avgHoldMs).toBe(5000)
  })

  it('badge matches calculateStyleBadge output', () => {
    const history: PlayResult[] = [
      makePlay({ size: 5000, pnl: 500 }),
      makePlay({ size: 4000, pnl: 400 }),
    ]
    const stats = calculateMatchStats(history, STARTING)
    expect(stats.badge).toBe(calculateStyleBadge(history, STARTING))
  })
})
