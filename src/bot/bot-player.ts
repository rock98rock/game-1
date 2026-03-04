import type { BotAction, PlayResult, MatchStats } from '../game/types'
import type { BotPersonality } from '../game/config'
import { GAME_CONFIG } from '../game/config'
import { PlayManager } from '../game/play-manager'
import { calculateMatchStats } from '../game/style-badge'
import { BotAI } from './bot-ai'

export class BotPlayer {
  private ai: BotAI
  private pm: PlayManager
  private personality: BotPersonality

  constructor(seed: number, personality: BotPersonality) {
    this.personality = personality
    this.ai = new BotAI(seed, personality)
    this.pm = new PlayManager()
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

    if (action.type === 'enter' && !this.pm.hasOpenPlay()) {
      const play = this.pm.enterPlay(action.direction, action.sizePercent, currentPrice, matchTimeMs)
      if (play === null) {
        this.ai.rejectEnter()
        return null
      }
      return action
    } else if (action.type === 'close' && this.pm.hasOpenPlay()) {
      const result = this.pm.closePlay(currentPrice, matchTimeMs)
      if (result) {
        return { type: 'close', result }
      }
    }

    return null
  }

  getBankroll(): number {
    return this.pm.getBankroll()
  }

  hasOpenPlay(): boolean {
    return this.pm.hasOpenPlay()
  }

  getLivePnL(currentPrice: number): number {
    return this.pm.getLivePnL(currentPrice)
  }

  forceClose(price: number, time: number): PlayResult | null {
    return this.pm.closePlay(price, time)
  }

  getStats(): MatchStats {
    return calculateMatchStats(this.pm.getHistory(), GAME_CONFIG.STARTING_BANKROLL)
  }

  reset(seed: number): void {
    this.ai.reset(seed)
    this.pm.reset()
  }
}
