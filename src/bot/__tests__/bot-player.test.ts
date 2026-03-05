import { describe, it, expect } from 'vitest'
import { BotPlayer } from '../bot-player'
import { GAME_CONFIG, BOT_PERSONALITIES } from '../../game/config'

// Use Nova personality as default for tests
const TEST_PERSONALITY = BOT_PERSONALITIES[2]! // Nova

describe('BotPlayer', () => {
  it('starts with starting bankroll', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    expect(bot.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
  })

  it('starts with no open play', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    expect(bot.hasOpenPlay()).toBe(false)
  })

  it('handles empty price buffer without crash', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    expect(() => bot.update(500, [], 0)).not.toThrow()
  })

  it('exposes name and color from personality', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    expect(bot.getName()).toBe('Nova')
    expect(bot.getColor()).toBe(0xaa44ff)
  })

  it('enters plays via internal PlayManager when BotAI decides', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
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
    const bot = new BotPlayer(42, TEST_PERSONALITY)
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

  it('returns BotAction with PlayResult on close', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    const prices = [100, 101, 102, 103, 104]

    let closeAction = null
    for (let t = 0; t < 180000; t += 500) {
      const action = bot.update(500, prices, t)
      if (action && action.type === 'close') {
        closeAction = action
        break
      }
    }

    expect(closeAction).not.toBeNull()
    expect(closeAction!.type).toBe('close')
    expect(closeAction!.result).toHaveProperty('pnl')
    expect(closeAction!.result).toHaveProperty('direction')
    expect(closeAction!.result).toHaveProperty('holdDurationMs')
  })

  it('forceClose(price, time) closes any open play', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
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
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    const result = bot.forceClose(100, 0)
    expect(result).toBeNull()
  })

  it('getStats() returns valid MatchStats', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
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
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    const stats = bot.getStats()
    expect(stats.plays).toBe(0)
    expect(stats.badge).toBe('Turtle')
  })

  it('reset(seed) restores initial state', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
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

    const bot1 = new BotPlayer(42, TEST_PERSONALITY)
    const bot2 = new BotPlayer(42, TEST_PERSONALITY)

    for (let t = 0; t < 180000; t += 500) {
      bot1.update(500, prices, t)
      bot2.update(500, prices, t)
    }

    expect(bot1.getBankroll()).toBe(bot2.getBankroll())
    expect(bot1.getStats()).toEqual(bot2.getStats())
  })

  it('getLivePnL(price) returns unrealized P&L when play open', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY)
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
    const bot = new BotPlayer(42, TEST_PERSONALITY)
    expect(bot.getLivePnL(100)).toBe(0)
  })

  // --- TRADER mode tests ---

  it('TRADER mode: enters plays via PositionManager', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY, 'TRADER')
    const prices = [100, 101, 102, 103, 104]

    let entered = false
    for (let t = 0; t < 60000 && !entered; t += 500) {
      bot.update(500, prices, t)
      if (bot.hasOpenPlay()) entered = true
    }

    expect(entered).toBe(true)
    expect(bot.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
  })

  it('TRADER mode: handles addon actions', () => {
    let foundAddon = false
    for (let seed = 0; seed < 200 && !foundAddon; seed++) {
      const traderBot = new BotPlayer(seed, TEST_PERSONALITY, 'TRADER')
      let inPlay = false
      for (let t = 0; t < 180000; t += 500) {
        // Rising prices after entry for profitability
        const basePrice = inPlay ? 100 + (t / 500) * 0.3 : 100
        const prices = [basePrice - 2, basePrice - 1, basePrice - 0.5, basePrice - 0.2, basePrice]
        const action = traderBot.update(500, prices, t)
        if (action && action.type === 'enter') inPlay = true
        if (action && (action.type === 'close' || action.type === 'partial_close')) inPlay = false
        if (action && action.type === 'addon') {
          foundAddon = true
          break
        }
      }
    }
    expect(foundAddon).toBe(true)
  })

  it('TRADER mode: forceClose closes entire position', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY, 'TRADER')
    const prices = [100, 101, 102, 103, 104]

    for (let t = 0; t < 60000; t += 500) {
      bot.update(500, prices, t)
      if (bot.hasOpenPlay()) break
    }

    expect(bot.hasOpenPlay()).toBe(true)
    const result = bot.forceClose(105, 60000)
    expect(result).not.toBeNull()
    expect(bot.hasOpenPlay()).toBe(false)
  })

  it('TRADER mode: reset restores initial state', () => {
    const bot = new BotPlayer(42, TEST_PERSONALITY, 'TRADER')
    const prices = [100, 101, 102, 103, 104]

    for (let t = 0; t < 60000; t += 500) {
      bot.update(500, prices, t)
    }

    bot.reset(42)
    expect(bot.getBankroll()).toBe(GAME_CONFIG.STARTING_BANKROLL)
    expect(bot.hasOpenPlay()).toBe(false)
  })
})
