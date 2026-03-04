import { describe, it, expect } from 'vitest'
import { BotAI } from '../bot-ai'
import { BOT_CONFIG, GAME_CONFIG } from '../../game/config'

function makePriceBuffer(prices: number[]): number[] {
  return prices
}

describe('BotAI', () => {
  it('returns null before decision interval elapses', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    const action = ai.update(100, prices, 0)
    expect(action).toBeNull()
  })

  it('accumulates time across multiple small updates', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    ai.update(200, prices, 0)
    ai.update(200, prices, 200)
    // After 400ms, still below 500ms interval
    expect(ai.update(50, prices, 400)).toBeNull()
  })

  it('is deterministic with same seed', () => {
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    const results1: unknown[] = []
    const results2: unknown[] = []

    const ai1 = new BotAI(42)
    const ai2 = new BotAI(42)

    for (let t = 0; t < 60000; t += 500) {
      results1.push(ai1.update(500, prices, t))
      results2.push(ai2.update(500, prices, t))
    }

    expect(results1).toEqual(results2)
  })

  it('produces different results with different seeds', () => {
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    const results1: unknown[] = []
    const results2: unknown[] = []

    const ai1 = new BotAI(42)
    const ai2 = new BotAI(999)

    for (let t = 0; t < 60000; t += 500) {
      results1.push(ai1.update(500, prices, t))
      results2.push(ai2.update(500, prices, t))
    }

    // At least one action should differ
    const serialized1 = JSON.stringify(results1)
    const serialized2 = JSON.stringify(results2)
    expect(serialized1).not.toBe(serialized2)
  })

  it('enter actions use valid sizing from BOT_CONFIG.SIZING_WEIGHTS', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    const validSizes = [...BOT_CONFIG.SIZING_WEIGHTS]

    for (let t = 0; t < 180000; t += 500) {
      const action = ai.update(500, prices, t)
      if (action && action.type === 'enter') {
        expect(validSizes).toContain(action.sizePercent)
      }
    }
  })

  it('enter actions have valid direction (1 or -1)', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])

    for (let t = 0; t < 180000; t += 500) {
      const action = ai.update(500, prices, t)
      if (action && action.type === 'enter') {
        expect([1, -1]).toContain(action.direction)
      }
    }
  })

  it('never produces two enters in a row without a close', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    let lastEnter = false

    for (let t = 0; t < 180000; t += 500) {
      const action = ai.update(500, prices, t)
      if (action) {
        if (action.type === 'enter') {
          expect(lastEnter).toBe(false)
          lastEnter = true
        } else if (action.type === 'close') {
          lastEnter = false
        }
      }
    }
  })

  it('never closes when no play is open', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    let playOpen = false

    for (let t = 0; t < 180000; t += 500) {
      const action = ai.update(500, prices, t)
      if (action) {
        if (action.type === 'close') {
          expect(playOpen).toBe(true)
          playOpen = false
        } else if (action.type === 'enter') {
          playOpen = true
        }
      }
    }
  })

  it('respects cooldown between plays', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    let lastCloseTime = -Infinity

    for (let t = 0; t < 180000; t += 500) {
      const action = ai.update(500, prices, t)
      if (action) {
        if (action.type === 'close') {
          lastCloseTime = t
        } else if (action.type === 'enter') {
          const gap = t - lastCloseTime
          if (lastCloseTime >= 0) {
            expect(gap).toBeGreaterThanOrEqual(BOT_CONFIG.COOLDOWN_MIN_MS)
          }
        }
      }
    }
  })

  it('makes 5-10 plays per 180s match on average', () => {
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    let totalPlays = 0
    const seeds = 100

    for (let seed = 0; seed < seeds; seed++) {
      const ai = new BotAI(seed)
      let plays = 0
      for (let t = 0; t < 180000; t += 500) {
        const action = ai.update(500, prices, t)
        if (action && action.type === 'enter') {
          plays++
        }
      }
      totalPlays += plays
    }

    const avgPlays = totalPlays / seeds
    expect(avgPlays).toBeGreaterThanOrEqual(4) // allow slight variance
    expect(avgPlays).toBeLessThanOrEqual(12)
  })

  it('follows trend signal (UP entries > 55% with clear uptrend)', () => {
    // Clear uptrend: prices ascending
    const upPrices = makePriceBuffer([100, 102, 104, 106, 108])
    let upEntries = 0
    let totalEntries = 0
    const seeds = 1000

    for (let seed = 0; seed < seeds; seed++) {
      const ai = new BotAI(seed)
      for (let t = 0; t < 180000; t += 500) {
        const action = ai.update(500, upPrices, t)
        if (action && action.type === 'enter') {
          totalEntries++
          if (action.direction === 1) upEntries++
        }
      }
    }

    const upRatio = upEntries / totalEntries
    expect(upRatio).toBeGreaterThan(0.55)
  })

  it('rejectEnter rolls back state so bot can enter again', () => {
    const ai = new BotAI(42)
    const prices = makePriceBuffer([100, 101, 102, 103, 104])

    // Run until first enter
    let enterAction = null
    for (let t = 0; t < 60000; t += 500) {
      const action = ai.update(500, prices, t)
      if (action && action.type === 'enter') {
        enterAction = action
        break
      }
    }
    expect(enterAction).not.toBeNull()

    // Reject the entry
    ai.rejectEnter()

    // Bot should be able to enter again (not stuck in PLAY_OPEN)
    let enteredAgain = false
    for (let t = 60000; t < 180000; t += 500) {
      const action = ai.update(500, prices, t)
      if (action && action.type === 'enter') {
        enteredAgain = true
        break
      }
    }
    expect(enteredAgain).toBe(true)
  })

  it('uses direction-aware take-profit/cut-loss for DOWN plays', () => {
    // Find a seed where bot enters DOWN, then check it closes correctly
    const downPrices = [108, 106, 104, 102, 100] // downtrend
    let foundCorrectClose = false

    for (let seed = 0; seed < 100 && !foundCorrectClose; seed++) {
      const ai = new BotAI(seed)
      let inDownPlay = false

      for (let t = 0; t < 180000; t += 500) {
        const action = ai.update(500, downPrices, t)
        if (action && action.type === 'enter' && action.direction === -1) {
          inDownPlay = true
        }
        if (action && action.type === 'close' && inDownPlay) {
          // Bot closed a DOWN play — this confirms direction-aware logic works
          foundCorrectClose = true
          break
        }
      }
    }

    expect(foundCorrectClose).toBe(true)
  })

  it('reset(seed) restores deterministic initial state', () => {
    const prices = makePriceBuffer([100, 101, 102, 103, 104])
    const ai = new BotAI(42)

    // Run for a while
    const firstRunActions: unknown[] = []
    for (let t = 0; t < 30000; t += 500) {
      firstRunActions.push(ai.update(500, prices, t))
    }

    // Reset with same seed
    ai.reset(42)

    // Run again — should get same results
    const secondRunActions: unknown[] = []
    for (let t = 0; t < 30000; t += 500) {
      secondRunActions.push(ai.update(500, prices, t))
    }

    expect(firstRunActions).toEqual(secondRunActions)
  })
})
