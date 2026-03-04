import { describe, it, expect } from 'vitest'
import { BotPlayer } from '../bot-player'
import { GAME_CONFIG } from '../../game/config'

describe('BotPlayer', () => {
  it('starts with starting bankroll', () => {
    const bot = new BotPlayer(42)
    expect(bot.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
  })

  it('starts with no open play', () => {
    const bot = new BotPlayer(42)
    expect(bot.hasOpenPlay()).toBe(false)
  })

  it('handles empty price buffer without crash', () => {
    const bot = new BotPlayer(42)
    expect(() => bot.update(500, [], 0)).not.toThrow()
  })

  it('enters plays via internal PlayManager when BotAI decides', () => {
    const bot = new BotPlayer(42)
    const prices = [100, 101, 102, 103, 104]

    // Run until bot enters a play
    let entered = false
    for (let t = 0; t < 60000 && !entered; t += 500) {
      bot.update(500, prices, t)
      if (bot.hasOpenPlay()) entered = true
    }

    expect(entered).toBe(true)
    expect(bot.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL) // not settled until close
  })

  it('closes plays and updates bankroll when BotAI decides to close', () => {
    const bot = new BotPlayer(42)
    const prices = [100, 101, 102, 103, 104]

    let hadOpenPlay = false
    let closedPlay = false
    for (let t = 0; t < 180000 && !closedPlay; t += 500) {
      bot.update(500, prices, t)
      if (bot.hasOpenPlay()) hadOpenPlay = true
      if (hadOpenPlay && !bot.hasOpenPlay()) closedPlay = true
    }

    expect(hadOpenPlay).toBe(true)
    expect(closedPlay).toBe(true)
  })

  it('forceClose(price, time) closes any open play', () => {
    const bot = new BotPlayer(42)
    const prices = [100, 101, 102, 103, 104]

    // Run until bot enters a play
    for (let t = 0; t < 60000; t += 500) {
      bot.update(500, prices, t)
      if (bot.hasOpenPlay()) break
    }

    expect(bot.hasOpenPlay()).toBe(true)
    const result = bot.forceClose(105, 60000)
    expect(result).not.toBeNull()
    expect(bot.hasOpenPlay()).toBe(false)
  })

  it('forceClose returns null when no play is open', () => {
    const bot = new BotPlayer(42)
    const result = bot.forceClose(100, 0)
    expect(result).toBeNull()
  })

  it('getStats() returns valid MatchStats', () => {
    const bot = new BotPlayer(42)
    const stats = bot.getStats()
    expect(stats).toHaveProperty('plays')
    expect(stats).toHaveProperty('wins')
    expect(stats).toHaveProperty('winRate')
    expect(stats).toHaveProperty('avgSizePercent')
    expect(stats).toHaveProperty('bestWin')
    expect(stats).toHaveProperty('worstLoss')
    expect(stats).toHaveProperty('avgHoldMs')
    expect(stats).toHaveProperty('badge')
  })

  it('getStats() reflects play history (0 plays → Turtle)', () => {
    const bot = new BotPlayer(42)
    const stats = bot.getStats()
    expect(stats.plays).toBe(0)
    expect(stats.badge).toBe('Turtle')
  })

  it('reset(seed) restores initial state', () => {
    const bot = new BotPlayer(42)
    const prices = [100, 101, 102, 103, 104]

    // Run for a while
    for (let t = 0; t < 60000; t += 500) {
      bot.update(500, prices, t)
    }

    bot.reset(42)
    expect(bot.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
    expect(bot.hasOpenPlay()).toBe(false)
    expect(bot.getStats().plays).toBe(0)
  })

  it('is deterministic with same seed', () => {
    const prices = [100, 101, 102, 103, 104]

    const bot1 = new BotPlayer(42)
    const bot2 = new BotPlayer(42)

    for (let t = 0; t < 180000; t += 500) {
      bot1.update(500, prices, t)
      bot2.update(500, prices, t)
    }

    expect(bot1.getBankroll()).toBe(bot2.getBankroll())
    expect(bot1.getStats()).toEqual(bot2.getStats())
  })

  it('getLivePnL(price) returns unrealized P&L when play open', () => {
    const bot = new BotPlayer(42)
    const prices = [100, 101, 102, 103, 104]

    // Run until bot enters a play
    for (let t = 0; t < 60000; t += 500) {
      bot.update(500, prices, t)
      if (bot.hasOpenPlay()) break
    }

    expect(bot.hasOpenPlay()).toBe(true)
    const pnl = bot.getLivePnL(110) // different from entry
    // Should be non-zero since price differs from entry
    expect(pnl).not.toBe(0)
  })

  it('getLivePnL(price) returns 0 when no play open', () => {
    const bot = new BotPlayer(42)
    expect(bot.getLivePnL(100)).toBe(0)
  })
})
