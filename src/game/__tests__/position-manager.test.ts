import { describe, it, expect } from 'vitest'
import { PositionManager } from '../position-manager'
import { GAME_CONFIG } from '../config'

describe('PositionManager', () => {
  it('starts with starting bankroll and no open position', () => {
    const pm = new PositionManager()
    expect(pm.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
    expect(pm.getOpenPosition()).toBeNull()
    expect(pm.getFreeBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
  })

  describe('addEntry', () => {
    it('creates a new position on first entry', () => {
      const pm = new PositionManager()
      const entry = pm.addEntry(1, 0.25, 100, 1000)
      expect(entry).not.toBeNull()
      expect(entry!.sizeCoins).toBe(2500) // 10000 * 0.25
      expect(entry!.direction).toBe(1)
      expect(entry!.entryPrice).toBe(100)

      const pos = pm.getOpenPosition()
      expect(pos).not.toBeNull()
      expect(pos!.direction).toBe(1)
      expect(pos!.totalSize).toBe(2500)
      expect(pos!.weightedAvgPrice).toBe(100)
      expect(pos!.entries).toHaveLength(1)
    })

    it('adds on to existing position in same direction', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000) // 2500 coins
      pm.addEntry(1, 0.10, 110, 2000) // 750 from remaining 7500

      const pos = pm.getOpenPosition()!
      expect(pos.entries).toHaveLength(2)
      expect(pos.totalSize).toBeCloseTo(3250)
      // weighted avg: (2500*100 + 750*110) / 3250 = 332500/3250 ≈ 102.31
      expect(pos.weightedAvgPrice).toBeCloseTo(102.31, 1)
    })

    it('rejects entry in opposite direction', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      const entry = pm.addEntry(-1, 0.10, 110, 2000)
      expect(entry).toBeNull()
    })

    it('uses free bankroll for sizing, not total', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.50, 100, 1000) // commits 5000
      // Free bankroll = 10000 - 5000 = 5000
      expect(pm.getFreeBankroll()).toBe(5000)

      const entry = pm.addEntry(1, 0.50, 110, 2000) // 50% of 5000 = 2500
      expect(entry).not.toBeNull()
      expect(entry!.sizeCoins).toBe(2500)
      expect(pm.getFreeBankroll()).toBe(2500)
    })

    it('rejects entry when free bankroll is < 1', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 1.0, 100, 1000) // commits all 10000
      expect(pm.getFreeBankroll()).toBe(0)

      const entry = pm.addEntry(1, 0.10, 110, 2000)
      expect(entry).toBeNull()
    })

    it('caps entries at MAX_POSITION_ENTRIES', () => {
      const pm = new PositionManager()
      for (let i = 0; i < GAME_CONFIG.MAX_POSITION_ENTRIES; i++) {
        pm.addEntry(1, 0.01, 100 + i, 1000 + i)
      }
      const extra = pm.addEntry(1, 0.01, 120, 5000)
      expect(extra).toBeNull()
    })
  })

  describe('closeAll', () => {
    it('closes entire position and returns PlayResult', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      const result = pm.closeAll(110, 5000)

      expect(result).not.toBeNull()
      expect(result!.direction).toBe(1)
      expect(result!.entryPrice).toBe(100) // weighted avg
      expect(result!.exitPrice).toBe(110)
      expect(result!.pnl).toBeGreaterThan(0)
      expect(result!.holdDurationMs).toBe(4000)
      expect(pm.getOpenPosition()).toBeNull()
    })

    it('settles P&L into bankroll', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000) // 2500 coins
      pm.closeAll(110, 5000) // pnl = 1 * 2500 * (10/100) * 3 = 750
      expect(pm.getBankroll()).toBeCloseTo(10750)
    })

    it('returns null when no position open', () => {
      const pm = new PositionManager()
      expect(pm.closeAll(100, 1000)).toBeNull()
    })

    it('handles multi-entry position close', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000) // 2500
      pm.addEntry(1, 0.10, 110, 2000) // 750
      // total size = 3250, avg ≈ 102.31
      const result = pm.closeAll(120, 5000)

      expect(result).not.toBeNull()
      expect(result!.pnl).toBeGreaterThan(0)
      expect(pm.getOpenPosition()).toBeNull()
      // hold duration from earliest entry
      expect(result!.holdDurationMs).toBe(4000) // 5000 - 1000
    })

    it('restores committed bankroll on close', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.50, 100, 1000) // commits 5000
      expect(pm.getFreeBankroll()).toBe(5000)
      pm.closeAll(100, 5000) // zero P&L
      expect(pm.getBankroll()).toBe(10000)
      expect(pm.getFreeBankroll()).toBe(10000)
    })
  })

  describe('closePartial', () => {
    it('closes a percentage of the position proportionally', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.50, 100, 1000) // 5000 coins

      const result = pm.closePartial(0.50, 110, 5000) // close 50%
      expect(result).not.toBeNull()
      expect(result!.size).toBeCloseTo(2500) // 50% of 5000

      const pos = pm.getOpenPosition()!
      expect(pos.totalSize).toBeCloseTo(2500) // remaining 50%
    })

    it('returns P&L only for the closed portion', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.50, 100, 1000) // 5000 coins
      const result = pm.closePartial(0.50, 110, 5000) // close 50%
      // P&L for 2500 coins: 1 * 2500 * (10/100) * 3 = 750
      expect(result!.pnl).toBeCloseTo(750)
    })

    it('proportionally reduces all entries', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000) // 2500
      pm.addEntry(1, 0.10, 110, 2000) // 750
      // total = 3250

      pm.closePartial(0.50, 120, 5000) // close 50%
      const pos = pm.getOpenPosition()!
      expect(pos.totalSize).toBeCloseTo(1625) // 50% of 3250
      expect(pos.entries).toHaveLength(2)
      expect(pos.entries[0]!.sizeCoins).toBeCloseTo(1250) // 50% of 2500
      expect(pos.entries[1]!.sizeCoins).toBeCloseTo(375) // 50% of 750
    })

    it('closing 100% is equivalent to closeAll', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      const result = pm.closePartial(1.0, 110, 5000)
      expect(result).not.toBeNull()
      expect(pm.getOpenPosition()).toBeNull()
    })

    it('removes dust entries (size < 1) after partial close', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.001, 100, 1000) // 10 coins (tiny)
      pm.addEntry(1, 0.25, 110, 2000)  // 2490 coins

      pm.closePartial(0.95, 120, 5000) // close 95%
      const pos = pm.getOpenPosition()
      // 10 * 0.05 = 0.5 → dust, should be removed
      // 2490 * 0.05 = 124.5 → kept
      if (pos) {
        for (const entry of pos.entries) {
          expect(entry.sizeCoins).toBeGreaterThanOrEqual(1)
        }
      }
    })

    it('returns null when no position open', () => {
      const pm = new PositionManager()
      expect(pm.closePartial(0.50, 100, 1000)).toBeNull()
    })

    it('settles partial P&L into bankroll', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.50, 100, 1000) // 5000 coins
      pm.closePartial(0.50, 110, 5000) // close 2500
      // P&L = 1 * 2500 * (10/100) * 3 = 750
      // Bankroll was 10000, committed was 5000, now committed is 2500
      // bankroll = 10000 + 750 = 10750
      expect(pm.getBankroll()).toBeCloseTo(10750)
      // Free = 10750 - 2500 = 8250
      expect(pm.getFreeBankroll()).toBeCloseTo(8250)
    })
  })

  describe('getLivePnL', () => {
    it('returns total P&L across all entries', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000) // 2500
      pm.addEntry(1, 0.10, 110, 2000) // 750
      // Entry 1: 1 * 2500 * ((120-100)/100) * 3 = 1500
      // Entry 2: 1 * 750 * ((120-110)/110) * 3 ≈ 204.55
      const pnl = pm.getLivePnL(120)
      expect(pnl).toBeCloseTo(1704.55, 0)
    })

    it('returns 0 when no position open', () => {
      const pm = new PositionManager()
      expect(pm.getLivePnL(100)).toBe(0)
    })

    it('handles DOWN direction', () => {
      const pm = new PositionManager()
      pm.addEntry(-1, 0.25, 100, 1000) // 2500
      const pnl = pm.getLivePnL(90) // price went down = profit for short
      expect(pnl).toBeGreaterThan(0)
    })
  })

  describe('getWeightedAvgPrice', () => {
    it('returns single entry price for one entry', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      expect(pm.getWeightedAvgPrice()).toBe(100)
    })

    it('returns weighted average for multiple entries', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000) // 2500
      pm.addEntry(1, 0.10, 110, 2000) // 750
      // (2500*100 + 750*110) / 3250 = 332500/3250 ≈ 102.31
      expect(pm.getWeightedAvgPrice()).toBeCloseTo(102.31, 1)
    })

    it('returns 0 when no position', () => {
      const pm = new PositionManager()
      expect(pm.getWeightedAvgPrice()).toBe(0)
    })

    it('updates after partial close', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      pm.addEntry(1, 0.10, 110, 2000)
      const avgBefore = pm.getWeightedAvgPrice()
      pm.closePartial(0.50, 120, 5000)
      // Weighted avg should be the same — proportional close preserves ratio
      expect(pm.getWeightedAvgPrice()).toBeCloseTo(avgBefore, 1)
    })
  })

  describe('history', () => {
    it('tracks closed plays in history', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      pm.closeAll(110, 5000)
      expect(pm.getHistory()).toHaveLength(1)
    })

    it('tracks partial closes in history', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      pm.closePartial(0.50, 110, 5000)
      pm.closeAll(120, 8000)
      expect(pm.getHistory()).toHaveLength(2)
    })
  })

  describe('reset', () => {
    it('resets to initial state', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      pm.closeAll(110, 5000)
      pm.reset()
      expect(pm.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
      expect(pm.getOpenPosition()).toBeNull()
      expect(pm.getHistory()).toHaveLength(0)
    })
  })

  describe('edge cases', () => {
    it('floors bankroll at 0 on big loss', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 1.0, 100, 1000)
      pm.closeAll(50, 5000) // massive loss
      expect(pm.getBankroll()).toBe(0)
    })

    it('handles zero P&L close', () => {
      const pm = new PositionManager()
      pm.addEntry(1, 0.25, 100, 1000)
      pm.closeAll(100, 5000) // same price
      expect(pm.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
    })
  })
})
