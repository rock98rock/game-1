import type { BotAction, BotAIAction, PlayResult, PlayMode, MatchStats } from '../game/types'
import type { BotPersonality } from '../game/config'
import { GAME_CONFIG } from '../game/config'
import { PlayManager } from '../game/play-manager'
import { PositionManager } from '../game/position-manager'
import { calculateMatchStats } from '../game/style-badge'
import { BotAI } from './bot-ai'

export class BotPlayer {
  private ai: BotAI
  private pm: PlayManager
  private positionMgr: PositionManager
  private personality: BotPersonality
  private mode: PlayMode

  constructor(seed: number, personality: BotPersonality, mode: PlayMode = 'ONE_SHOT') {
    this.personality = personality
    this.mode = mode
    this.ai = new BotAI(seed, personality, mode)
    this.pm = new PlayManager()
    this.positionMgr = new PositionManager()
  }

  getName(): string {
    return this.personality.name
  }

  getColor(): number {
    return this.personality.color
  }

  update(dtMs: number, priceBuffer: number[], matchTimeMs: number): BotAction | null {
    const action = this.ai.update(dtMs, priceBuffer, matchTimeMs)

    if (action === null || priceBuffer.length === 0) {
      return null
    }

    const currentPrice = priceBuffer[priceBuffer.length - 1]!

    if (this.mode === 'TRADER') {
      return this.applyTraderAction(action, currentPrice, matchTimeMs)
    }

    return this.applyOneShotAction(action, currentPrice, matchTimeMs)
  }

  private applyOneShotAction(
    action: BotAIAction,
    currentPrice: number,
    matchTimeMs: number,
  ): BotAction | null {
    if (action.type === 'enter' && !this.pm.hasOpenPlay()) {
      const play = this.pm.enterPlay(
        action.direction,
        action.sizePercent,
        currentPrice,
        matchTimeMs,
      )
      if (play === null) {
        this.ai.rejectEnter()
        return null
      }
      return { type: 'enter', direction: action.direction, sizePercent: action.sizePercent }
    } else if (action.type === 'close' && this.pm.hasOpenPlay()) {
      const result = this.pm.closePlay(currentPrice, matchTimeMs)
      if (result) {
        return { type: 'close', result }
      }
    }
    return null
  }

  private applyTraderAction(
    action: BotAIAction,
    currentPrice: number,
    matchTimeMs: number,
  ): BotAction | null {
    if (action.type === 'enter' && !this.positionMgr.hasOpenPlay()) {
      const entry = this.positionMgr.addEntry(
        action.direction,
        action.sizePercent,
        currentPrice,
        matchTimeMs,
      )
      if (entry === null) {
        this.ai.rejectEnter()
        return null
      }
      return { type: 'enter', direction: action.direction, sizePercent: action.sizePercent }
    } else if (action.type === 'addon' && this.positionMgr.hasOpenPlay()) {
      const entry = this.positionMgr.addEntry(
        this.positionMgr.getOpenPosition()!.direction,
        action.sizePercent,
        currentPrice,
        matchTimeMs,
      )
      if (entry === null) return null
      return { type: 'addon', sizePercent: action.sizePercent }
    } else if (action.type === 'partial_close' && this.positionMgr.hasOpenPlay()) {
      const result = this.positionMgr.closePartial(action.percent, currentPrice, matchTimeMs)
      if (result) {
        return { type: 'partial_close', result }
      }
    } else if (action.type === 'close' && this.positionMgr.hasOpenPlay()) {
      const result = this.positionMgr.closeAll(currentPrice, matchTimeMs)
      if (result) {
        return { type: 'close', result }
      }
    }
    return null
  }

  getBankroll(): number {
    return this.mode === 'TRADER' ? this.positionMgr.getBankroll() : this.pm.getBankroll()
  }

  hasOpenPlay(): boolean {
    return this.mode === 'TRADER' ? this.positionMgr.hasOpenPlay() : this.pm.hasOpenPlay()
  }

  getLivePnL(currentPrice: number): number {
    return this.mode === 'TRADER' ? this.positionMgr.getLivePnL(currentPrice) : this.pm.getLivePnL(currentPrice)
  }

  /** Check if floating loss exceeds bankroll — auto-liquidate if so */
  checkLiquidation(currentPrice: number, matchTimeMs: number): PlayResult | null {
    if (!this.hasOpenPlay()) return null

    const livePnL = this.getLivePnL(currentPrice)
    const bankroll = this.getBankroll()

    if (bankroll + livePnL > 0) return null

    // Liquidated — force close, bankroll goes to 0
    const result = this.forceClose(currentPrice, matchTimeMs)
    if (result) {
      this.ai.rejectEnter() // reset AI state so it doesn't try to trade with 0 bankroll
    }
    return result
  }

  forceClose(price: number, time: number): PlayResult | null {
    return this.mode === 'TRADER' ? this.positionMgr.closeAll(price, time) : this.pm.closePlay(price, time)
  }

  getStats(): MatchStats {
    const history = this.mode === 'TRADER' ? this.positionMgr.getHistory() : this.pm.getHistory()
    return calculateMatchStats(history, GAME_CONFIG.STARTING_BANKROLL)
  }

  reset(seed: number): void {
    this.ai.reset(seed)
    this.pm.reset()
    this.positionMgr.reset()
  }
}
