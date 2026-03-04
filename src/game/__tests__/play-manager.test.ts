import { describe, it, expect } from 'vitest'
import { PlayManager } from '../play-manager'
import { GAME_CONFIG } from '../config'

describe('PlayManager', () => {
  it('starts with starting bankroll and no open play', () => {
    const pm = new PlayManager()
    expect(pm.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
    expect(pm.hasOpenPlay()).toBe(false)
    expect(pm.getOpenPlay()).toBeNull()
  })

  it('can enter a play when none is open', () => {
    const pm = new PlayManager()
    const play = pm.enterPlay(1, 0.25, 100, 1000)
    expect(play).not.toBeNull()
    expect(play!.direction).toBe(1)
    expect(play!.sizePercent).toBe(0.25)
    expect(play!.entryPrice).toBe(100)
    expect(play!.size).toBe(2500) // 10000 * 0.25
    expect(pm.hasOpenPlay()).toBe(true)
  })

  it('cannot enter a play when one is already open', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000)
    const second = pm.enterPlay(-1, 0.50, 105, 2000)
    expect(second).toBeNull()
  })

  it('closes play and returns correct P&L result', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000)
    const result = pm.closePlay(110, 5000)
    expect(result).not.toBeNull()
    expect(result!.direction).toBe(1)
    expect(result!.entryPrice).toBe(100)
    expect(result!.exitPrice).toBe(110)
    expect(result!.pnl).toBeGreaterThan(0)
    expect(result!.holdDurationMs).toBe(4000) // 5000 - 1000
  })

  it('updates bankroll on close', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000) // size = 2500
    pm.closePlay(110, 5000) // +10% price = +250 P&L
    expect(pm.getBankroll()).toBeCloseTo(10250)
  })

  it('clears open play after close', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000)
    pm.closePlay(110, 5000)
    expect(pm.hasOpenPlay()).toBe(false)
    expect(pm.getOpenPlay()).toBeNull()
  })

  it('returns null when closing with no open play', () => {
    const pm = new PlayManager()
    expect(pm.closePlay(100, 1000)).toBeNull()
  })

  it('calculates live P&L without closing', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000) // size = 2500
    const livePnL = pm.getLivePnL(110) // +10%
    expect(livePnL).toBeCloseTo(250) // 2500 * 10/100
    // Play is still open
    expect(pm.hasOpenPlay()).toBe(true)
  })

  it('returns 0 live P&L when no play is open', () => {
    const pm = new PlayManager()
    expect(pm.getLivePnL(100)).toBe(0)
  })

  it('tracks play history', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000)
    pm.closePlay(110, 5000)
    pm.enterPlay(-1, 0.10, 108, 6000)
    pm.closePlay(105, 8000)

    const history = pm.getHistory()
    expect(history).toHaveLength(2)
    expect(history[0]!.direction).toBe(1)
    expect(history[1]!.direction).toBe(-1)
  })

  it('handles close at same price (zero P&L)', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000)
    const result = pm.closePlay(100, 5000)
    expect(result!.pnl).toBe(0)
    expect(pm.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
  })

  it('floors bankroll at 0 on big loss', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 1.00, 100, 1000) // all-in = 10000
    // P&L = 1 * 10000 * ((1 - 100) / 100) = -9900 → bankroll = 100
    pm.closePlay(1, 5000)
    expect(pm.getBankroll()).toBe(100)
    // Now enter again with the 100 remaining and lose even that
    pm.enterPlay(1, 1.00, 50, 6000) // all-in on 100
    pm.closePlay(0.001, 7000) // price near zero → ~100% loss → floored to 0
    expect(pm.getBankroll()).toBeCloseTo(0, 1)
  })

  it('can enter new play after closing previous', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000)
    pm.closePlay(110, 5000)
    const second = pm.enterPlay(-1, 0.10, 108, 6000)
    expect(second).not.toBeNull()
    expect(pm.hasOpenPlay()).toBe(true)
  })

  it('resets to initial state', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 0.25, 100, 1000)
    pm.closePlay(110, 5000)
    pm.reset()
    expect(pm.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
    expect(pm.hasOpenPlay()).toBe(false)
    expect(pm.getHistory()).toHaveLength(0)
  })

  it('rejects entering a play when bankroll is zero', () => {
    const pm = new PlayManager()
    pm.enterPlay(1, 1.00, 100, 1000)  // all-in
    pm.closePlay(0.001, 2000)          // near-total loss → bankroll ≈ 0
    const play = pm.enterPlay(1, 0.25, 50, 3000)
    expect(play).toBeNull()
    expect(pm.hasOpenPlay()).toBe(false)
  })

  it('calculates play size from current bankroll (not starting)', () => {
    const pm = new PlayManager()
    // First play: win some
    pm.enterPlay(1, 0.25, 100, 1000) // 2500 of 10000
    pm.closePlay(120, 5000) // +20% on 2500 = +500
    // Bankroll now ~10500
    const play = pm.enterPlay(1, 0.50, 120, 6000)
    // Size should be 50% of ~10500, not 50% of 10000
    expect(play!.size).toBeGreaterThan(5000)
  })
})
