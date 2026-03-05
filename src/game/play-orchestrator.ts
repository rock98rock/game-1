import type { Direction, PlayMode, OpenPlay, OpenPosition, PlayResult, ChargeAction, PositionEntry } from './types'
import { PlayManager } from './play-manager'
import { PositionManager } from './position-manager'
import { PlayStateMachine } from '../core/play-state-machine'
import { calculateCharge } from './charge-calculator'
import { GAME_CONFIG } from './config'

export interface ChargeResult {
  readonly threshold: number
  readonly absoluteSize: number
  readonly percent: number
}

export class PlayOrchestrator {
  readonly mode: PlayMode
  readonly stateMachine: PlayStateMachine
  private playManager: PlayManager
  private positionManager: PositionManager

  private chargeDirection: Direction = 1
  private chargeStartTime = 0
  private chargeAction: ChargeAction = 'enter'
  private isCharging = false

  constructor(mode: PlayMode, stateMachine: PlayStateMachine) {
    this.mode = mode
    this.stateMachine = stateMachine
    this.playManager = new PlayManager()
    this.positionManager = new PositionManager()
  }

  getBankroll(): number {
    return this.mode === 'TRADER'
      ? this.positionManager.getBankroll()
      : this.playManager.getBankroll()
  }

  getFreeBankroll(): number {
    return this.mode === 'TRADER'
      ? this.positionManager.getFreeBankroll()
      : this.playManager.getBankroll()
  }

  getLivePnL(currentPrice: number): number {
    return this.mode === 'TRADER'
      ? this.positionManager.getLivePnL(currentPrice)
      : this.playManager.getLivePnL(currentPrice)
  }

  getHistory(): readonly PlayResult[] {
    return this.mode === 'TRADER'
      ? this.positionManager.getHistory()
      : this.playManager.getHistory()
  }

  hasOpenPlay(): boolean {
    return this.mode === 'TRADER'
      ? this.positionManager.hasOpenPlay()
      : this.playManager.hasOpenPlay()
  }

  getOpenPlay(): OpenPlay | null {
    return this.playManager.getOpenPlay()
  }

  getOpenPosition(): OpenPosition | null {
    return this.positionManager.getOpenPosition()
  }

  getChargeAction(): ChargeAction {
    return this.chargeAction
  }

  getIsCharging(): boolean {
    return this.isCharging
  }

  getChargeDirection(): Direction {
    return this.chargeDirection
  }

  /** Can the player add on? (TRADER mode, has free bankroll, has open position) */
  canAddon(): boolean {
    return this.mode === 'TRADER'
      && this.positionManager.hasOpenPlay()
      && this.positionManager.getFreeBankroll() >= 1
  }

  // --- Charge: initial entry ---

  startCharge(direction: Direction, matchTime: number): boolean {
    if (!this.stateMachine.canTransition('CHARGING')) return false

    this.chargeDirection = direction
    this.chargeStartTime = matchTime
    this.chargeAction = 'enter'
    this.isCharging = true
    this.stateMachine.transition('CHARGING')
    return true
  }

  calculateCurrentCharge(matchTime: number): ChargeResult {
    const holdMs = matchTime - this.chargeStartTime
    const bankroll = this.chargeAction === 'addon'
      ? this.positionManager.getFreeBankroll()
      : this.getBankroll()
    return calculateCharge(holdMs, bankroll)
  }

  releaseCharge(matchTime: number, currentPrice: number): PlayResult | OpenPlay | PositionEntry | null {
    const state = this.stateMachine.getState()

    if (state === 'CHARGING') {
      return this.releaseInitialCharge(matchTime, currentPrice)
    }
    if (state === 'CHARGING_ADDON') {
      return this.releaseAddonCharge(matchTime, currentPrice)
    }
    if (state === 'CHARGING_CLOSE') {
      return this.releaseCloseCharge(matchTime, currentPrice)
    }

    return null
  }

  private releaseInitialCharge(matchTime: number, currentPrice: number): OpenPlay | PositionEntry | null {
    const charge = this.calculateCurrentCharge(matchTime)
    this.isCharging = false

    if (charge.threshold <= 0) {
      this.stateMachine.transition('IDLE')
      return null
    }

    if (this.mode === 'TRADER') {
      const entry = this.positionManager.addEntry(
        this.chargeDirection,
        charge.threshold,
        currentPrice,
        matchTime,
      )
      if (entry) {
        this.stateMachine.transition('PLAY_OPEN')
        return entry
      }
      this.stateMachine.transition('IDLE')
      return null
    }

    const play = this.playManager.enterPlay(
      this.chargeDirection,
      charge.threshold,
      currentPrice,
      matchTime,
    )

    if (play) {
      this.stateMachine.transition('PLAY_OPEN')
      return play
    }

    this.stateMachine.transition('IDLE')
    return null
  }

  // --- Charge: add-on (TRADER only) ---

  startAddonCharge(matchTime: number): boolean {
    if (this.mode !== 'TRADER') return false
    if (!this.canAddon()) return false
    if (!this.stateMachine.canTransition('CHARGING_ADDON')) return false

    this.chargeStartTime = matchTime
    this.chargeAction = 'addon'
    this.isCharging = true
    this.stateMachine.transition('CHARGING_ADDON')
    return true
  }

  private releaseAddonCharge(matchTime: number, currentPrice: number): PositionEntry | null {
    const charge = this.calculateCurrentCharge(matchTime)
    this.isCharging = false

    if (charge.threshold <= 0) {
      this.stateMachine.transition('PLAY_OPEN')
      return null
    }

    const position = this.positionManager.getOpenPosition()
    if (!position) {
      this.stateMachine.transition('PLAY_OPEN')
      return null
    }

    const entry = this.positionManager.addEntry(
      position.direction,
      charge.threshold,
      currentPrice,
      matchTime,
    )

    this.stateMachine.transition('PLAY_OPEN')
    return entry
  }

  // --- Charge: partial close (TRADER only) ---

  startCloseCharge(matchTime: number): boolean {
    if (this.mode !== 'TRADER') return false
    if (!this.positionManager.hasOpenPlay()) return false
    if (!this.stateMachine.canTransition('CHARGING_CLOSE')) return false

    this.chargeStartTime = matchTime
    this.chargeAction = 'partial_close'
    this.isCharging = true
    this.stateMachine.transition('CHARGING_CLOSE')
    return true
  }

  private releaseCloseCharge(matchTime: number, currentPrice: number): PlayResult | null {
    const charge = this.calculateCurrentCharge(matchTime)
    this.isCharging = false

    if (charge.threshold <= 0) {
      this.stateMachine.transition('PLAY_OPEN')
      return null
    }

    // Tap (minimum charge) = close all; hold = partial close
    const closePercent = charge.threshold <= GAME_CONFIG.CHARGE_THRESHOLDS[0]
      ? 1.0
      : charge.threshold
    const result = this.positionManager.closePartial(closePercent, currentPrice, matchTime)

    if (result) {
      // If position fully closed, go to IDLE; otherwise stay in PLAY_OPEN
      if (!this.positionManager.hasOpenPlay()) {
        this.stateMachine.transition('IDLE')
      } else {
        this.stateMachine.transition('PLAY_OPEN')
      }
      return result
    }

    this.stateMachine.transition('PLAY_OPEN')
    return null
  }

  // --- Cancel ---

  cancelCharge(): boolean {
    const state = this.stateMachine.getState()

    if (state === 'CHARGING') {
      this.isCharging = false
      this.stateMachine.transition('IDLE')
      return true
    }

    if (state === 'CHARGING_ADDON' || state === 'CHARGING_CLOSE') {
      this.isCharging = false
      this.stateMachine.transition('PLAY_OPEN')
      return true
    }

    return false
  }

  // --- Close ---

  /** Close the current play — ONE_SHOT: closes single play, TRADER: closes all */
  closePlay(currentPrice: number, matchTime: number): PlayResult | null {
    if (this.stateMachine.getState() !== 'PLAY_OPEN') return null

    if (this.mode === 'TRADER') {
      const result = this.positionManager.closeAll(currentPrice, matchTime)
      if (result) {
        this.stateMachine.transition('IDLE')
        return result
      }
      return null
    }

    const result = this.playManager.closePlay(currentPrice, matchTime)
    if (result) {
      this.stateMachine.transition('IDLE')
      return result
    }

    return null
  }

  /** Check if floating loss exceeds bankroll — auto-liquidate if so */
  checkLiquidation(currentPrice: number, matchTime: number): PlayResult | null {
    if (!this.hasOpenPlay()) return null

    const livePnL = this.getLivePnL(currentPrice)
    const bankroll = this.getBankroll()

    if (bankroll + livePnL > 0) return null

    // Liquidated — force close at current price, bankroll goes to 0
    this.isCharging = false
    let result: PlayResult | null

    if (this.mode === 'TRADER') {
      result = this.positionManager.closeAll(currentPrice, matchTime)
    } else {
      result = this.playManager.closePlay(currentPrice, matchTime)
    }

    if (result) {
      this.stateMachine.transition('IDLE')
    }

    return result
  }

  /** Force close for match end — bypasses state machine */
  forceClose(currentPrice: number, matchTime: number): PlayResult | null {
    this.isCharging = false
    if (this.mode === 'TRADER') {
      return this.positionManager.closeAll(currentPrice, matchTime)
    }
    return this.playManager.closePlay(currentPrice, matchTime)
  }

  reset(): void {
    this.playManager.reset()
    this.positionManager.reset()
    this.isCharging = false
    this.chargeAction = 'enter'
  }
}
