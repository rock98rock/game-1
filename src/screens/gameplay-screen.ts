import { Container } from 'pixi.js'
import type { IScreen } from '../core/screen-manager'
import type { Direction } from '../game/types'
import { GAME_CONFIG } from '../game/config'
import { ChartGenerator } from '../game/chart-generator'
import { PlayManager } from '../game/play-manager'
import { PlayStateMachine } from '../core/play-state-machine'
import { eventBus } from '../core/event-bus'
import { calculateCharge } from '../game/charge-calculator'
import { ChartRenderer } from '../ui/chart-renderer'
import { TouchZones } from '../ui/touch-zones'
import { ChargeBar } from '../ui/charge-bar'
import { ActivePlayHud } from '../ui/active-play-hud'
import { EntryMarker } from '../ui/entry-marker'
import { Hud } from '../ui/hud'

/** Layout proportions */
const HUD_TOTAL_HEIGHT = 72 // top HUD + bot status
const TOUCH_ZONE_HEIGHT = 160
const CHARGE_BAR_HEIGHT = 44
const CHART_PADDING_BOTTOM = 8

export class GameplayScreen implements IScreen {
  readonly view = new Container()

  private chartGen: ChartGenerator
  private playManager: PlayManager
  private stateMachine: PlayStateMachine

  private chartRenderer: ChartRenderer
  private touchZones: TouchZones
  private chargeBar: ChargeBar
  private activePlayHud: ActivePlayHud
  private entryMarker: EntryMarker
  private hud: Hud

  // Charging state — preallocated, no allocs in hot path
  private chargeDirection: Direction = 1
  private chargeStartTime = 0
  private isCharging = false
  private matchTime = 0

  // Match timer — logic layer owns this, HUD just displays it
  private remainingSeconds: number = GAME_CONFIG.MATCH_DURATION_S
  private _matchEnded = false

  // Screen dimensions
  private screenWidth = 0
  private screenHeight = 0

  constructor() {
    const seed = Date.now()
    this.chartGen = new ChartGenerator(seed)
    this.playManager = new PlayManager()
    this.stateMachine = new PlayStateMachine()

    // UI components
    this.hud = new Hud()
    this.chartRenderer = new ChartRenderer(this.chartGen)
    this.entryMarker = new EntryMarker()
    this.chargeBar = new ChargeBar()
    this.activePlayHud = new ActivePlayHud({
      onClose: () => this.closePlay(),
    })
    this.touchZones = new TouchZones({
      onChargeStart: (dir) => this.startCharge(dir),
      onChargeRelease: (dir) => this.releaseCharge(dir),
      onChargeCancel: () => this.cancelCharge(),
    })

    // Layer order (bottom to top)
    this.view.addChild(this.hud)
    this.view.addChild(this.chartRenderer)
    this.view.addChild(this.entryMarker)
    this.view.addChild(this.activePlayHud)
    this.view.addChild(this.chargeBar)
    this.view.addChild(this.touchZones)

    // Listen for state changes to update UI
    this.stateMachine.onStateChange((_from, to) => {
      this.touchZones.updateState(to)
      if (to === 'CHARGING') {
        this.chargeBar.show()
      } else {
        this.chargeBar.hide()
      }
    })
  }

  resize(width: number, height: number): void {
    this.screenWidth = width
    this.screenHeight = height

    // Layout: HUD | Chart | ChargeBar | TouchZones
    const chartHeight = height - HUD_TOTAL_HEIGHT - TOUCH_ZONE_HEIGHT - CHARGE_BAR_HEIGHT - CHART_PADDING_BOTTOM

    this.hud.resize(width)
    this.hud.position.set(0, 0)

    this.chartRenderer.position.set(0, HUD_TOTAL_HEIGHT)
    this.chartRenderer.resize(width, chartHeight)

    this.entryMarker.position.set(0, HUD_TOTAL_HEIGHT)
    this.entryMarker.resize(width, chartHeight)

    this.activePlayHud.position.set(16, HUD_TOTAL_HEIGHT + 16)
    this.activePlayHud.resize(width - 32, chartHeight - 32)

    const chargeBarY = HUD_TOTAL_HEIGHT + chartHeight + CHART_PADDING_BOTTOM
    this.chargeBar.position.set(16, chargeBarY)
    this.chargeBar.resize(width - 32)

    const touchZoneY = height - TOUCH_ZONE_HEIGHT
    this.touchZones.position.set(8, touchZoneY)
    this.touchZones.resize(width - 16, TOUCH_ZONE_HEIGHT - 8)
  }

  update(dt: number): void {
    if (this._matchEnded) return

    // Convert PixiJS dt (ticker units) to milliseconds
    const dtMs = (dt / 60) * 1000

    // Update match time and countdown (logic layer)
    this.matchTime += dtMs
    this.remainingSeconds -= dtMs / 1000
    if (this.remainingSeconds < 0) this.remainingSeconds = 0

    // Chart generation
    this.chartGen.tick(dtMs)
    this.chartRenderer.update()

    // HUD timer — display only, reads from logic layer
    this.hud.setTimer(this.remainingSeconds)

    // Check match end
    if (this.remainingSeconds <= 0) {
      this.handleMatchEnd()
      return
    }

    // Charging update
    if (this.isCharging) {
      const holdMs = this.matchTime - this.chargeStartTime
      const charge = calculateCharge(holdMs, this.playManager.getBankroll())
      this.chargeBar.update(charge)
    }

    // Live P&L update
    if (this.stateMachine.getState() === 'PLAY_OPEN') {
      const currentPrice = this.chartGen.getCurrentPrice()
      const pnl = this.playManager.getLivePnL(currentPrice)
      this.activePlayHud.updatePnL(pnl)
    }
  }

  private startCharge(direction: Direction): void {
    if (!this.stateMachine.canTransition('CHARGING')) return

    this.chargeDirection = direction
    this.chargeStartTime = this.matchTime
    this.isCharging = true
    this.stateMachine.transition('CHARGING')
    eventBus.emit('charge:start', { direction })
  }

  private releaseCharge(_direction: Direction): void {
    if (this.stateMachine.getState() !== 'CHARGING') return

    const holdMs = this.matchTime - this.chargeStartTime
    const charge = calculateCharge(holdMs, this.playManager.getBankroll())
    this.isCharging = false

    if (charge.threshold <= 0) {
      // Not enough charge — cancel
      this.cancelCharge()
      return
    }

    const currentPrice = this.chartGen.getCurrentPrice()
    const play = this.playManager.enterPlay(
      this.chargeDirection,
      charge.threshold,
      currentPrice,
      this.matchTime,
    )

    if (play) {
      this.stateMachine.transition('PLAY_OPEN')
      this.activePlayHud.show(play)
      this.activePlayHud.updatePnL(0)
      eventBus.emit('play:enter', play)
      this.hud.updateBankroll(this.playManager.getBankroll())
    }
  }

  private cancelCharge(): void {
    if (this.stateMachine.getState() !== 'CHARGING') return

    this.isCharging = false
    this.stateMachine.transition('IDLE')
    eventBus.emit('charge:cancel', undefined)
  }

  private closePlay(): void {
    if (this.stateMachine.getState() !== 'PLAY_OPEN') return

    const currentPrice = this.chartGen.getCurrentPrice()
    const result = this.playManager.closePlay(currentPrice, this.matchTime)

    if (result) {
      this.stateMachine.transition('IDLE')
      this.activePlayHud.hide()
      this.entryMarker.hide()
      this.hud.updateBankroll(this.playManager.getBankroll())
      eventBus.emit('play:close', result)
    }
  }

  private handleMatchEnd(): void {
    if (this._matchEnded) return
    this._matchEnded = true

    // Auto-close any open play
    if (this.stateMachine.getState() === 'PLAY_OPEN') {
      this.closePlay()
    }
    if (this.stateMachine.getState() === 'CHARGING') {
      this.cancelCharge()
    }
    // Week 1: just stop. No result screen yet (Week 2 scope).
  }

  destroy(): void {
    this.touchZones.destroy()
    this.activePlayHud.destroy()
    this.view.destroy({ children: true })
  }
}
