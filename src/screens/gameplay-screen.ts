import { Container } from 'pixi.js'
import gsap from 'gsap'
import type { IScreen } from '../core/screen-manager'
import type { BotAction, Direction, MatchResult, ParticipantResult, PlayResult } from '../game/types'
import { GAME_CONFIG, BOT_PERSONALITIES, PLAYER_COLOR, VOLATILITY, DIFFICULTY_CONFIG, ZOOM_LEVELS } from '../game/config'
import { ChartGenerator } from '../game/chart-generator'
import { PlayManager } from '../game/play-manager'
import { PlayStateMachine } from '../core/play-state-machine'
import { eventBus } from '../core/event-bus'
import { calculateCharge } from '../game/charge-calculator'
import { calculateMatchStats } from '../game/style-badge'
import { BotPlayer } from '../bot/bot-player'
import { ChartRenderer } from '../ui/chart-renderer'
import { TouchZones } from '../ui/touch-zones'
import { ChargeBar } from '../ui/charge-bar'
import { ActivePlayHud } from '../ui/active-play-hud'
import { EntryMarker } from '../ui/entry-marker'
import { PnlFill } from '../ui/pnl-fill'
import { ExitMarkerPool } from '../ui/exit-marker-pool'
import { Hud } from '../ui/hud'
import { soundManager } from '../audio/sound-manager'
import { GameAudioController } from '../audio/game-audio-controller'
import { CoinBurst } from '../ui/coin-burst'
import { BotDrama } from '../ui/bot-drama'
import { ChartZoomControls } from '../ui/chart-zoom-controls'
import { createMatchHistory } from '../game/match-history'
import { calculateDifficulty, applyDifficulty } from '../game/difficulty-manager'
import { ChartPacer } from '../game/chart-pacer'
import { RubberBand } from '../game/rubber-band'

/** Layout proportions */
const HUD_TOTAL_HEIGHT = 100 // timer + 4-row leaderboard
const TOUCH_ZONE_HEIGHT = 160
const CHARGE_BAR_HEIGHT = 44
const CHART_PADDING_BOTTOM = 8

export class GameplayScreen implements IScreen {
  readonly view = new Container()

  private chartGen: ChartGenerator
  private playManager: PlayManager
  private stateMachine: PlayStateMachine
  private bots: BotPlayer[]

  private chartRenderer: ChartRenderer
  private touchZones: TouchZones
  private chargeBar: ChargeBar
  private activePlayHud: ActivePlayHud
  private entryMarker: EntryMarker
  private pnlFill: PnlFill
  private exitMarkerPool: ExitMarkerPool
  private hud: Hud
  private botDrama: BotDrama
  private zoomControls: ChartZoomControls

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

  // Match end callback
  private _onMatchEnd: ((result: MatchResult) => void) | null = null

  // Preallocated price buffer for bot — reused each frame
  private _botPriceBuffer: number[] = []
  private _botBankrollBuffer: number[] = []

  // Preallocated leaderboard entries — mutated in-place each frame
  private _leaderboardEntries: import('../ui/hud').LeaderboardEntry[] = []

  // Burst state tracking — emit event only on transitions
  private _wasBurstActive = false
  private _lastHeartbeatIntensity = -1

  // Audio controller — owns all audio event wiring
  private audioController: GameAudioController

  // Phase 4: Adaptive AI
  private chartPacer: ChartPacer
  private rubberBand: RubberBand
  private matchHistory: ReturnType<typeof createMatchHistory>

  // Coin burst particles
  private coinBurst: CoinBurst
  private _onCoinBurst = (result: PlayResult) => {
    if (result.pnl > 0) {
      const pos = this.activePlayHud.getCloseButtonWorldPosition()
      this.coinBurst.burst(pos.x, pos.y)
    }
  }

  // Screen shake — targets gameLayer, not app.stage
  private _gameLayer: Container | null = null
  private _onShakeClose = (result: PlayResult) => {
    if (!this._gameLayer) return
    const threshold = this.playManager.getBankroll() * GAME_CONFIG.SHAKE_THRESHOLD_PERCENT
    if (result.pnl > threshold) {
      this.shakeGameLayer()
    }
  }

  constructor(seed?: number, gameLayer?: Container) {
    this._gameLayer = gameLayer ?? null
    const s = seed ?? Date.now()
    this.chartGen = new ChartGenerator(s)
    this.playManager = new PlayManager()
    this.stateMachine = new PlayStateMachine()

    // Phase 4: Adaptive AI — read match history, calculate difficulty
    this.matchHistory = createMatchHistory()
    const history = this.matchHistory.getRecent(DIFFICULTY_CONFIG.HISTORY_SIZE)
    const difficultyModifier = calculateDifficulty(history)

    // Create 3 bots with difficulty-adjusted personalities
    this.bots = BOT_PERSONALITIES.map((p, i) => {
      const adjusted = applyDifficulty(p, difficultyModifier)
      return new BotPlayer(s + i + 1, adjusted)
    })

    // Chart pacer (separate from burst system)
    this.chartPacer = new ChartPacer(s + 100, difficultyModifier)

    // Rubber band (external to chart generator)
    this.rubberBand = new RubberBand()

    // Preallocate leaderboard entries (player + 3 bots)
    this._leaderboardEntries = [
      { name: 'You', color: PLAYER_COLOR, bankroll: GAME_CONFIG.STARTING_BANKROLL, isPlayer: true },
      ...this.bots.map(b => ({
        name: b.getName(), color: b.getColor(), bankroll: GAME_CONFIG.STARTING_BANKROLL, isPlayer: false,
      })),
    ]

    // UI components
    this.hud = new Hud()
    this.chartRenderer = new ChartRenderer(this.chartGen)
    this.entryMarker = new EntryMarker()
    this.pnlFill = new PnlFill()
    this.exitMarkerPool = new ExitMarkerPool()
    this.chargeBar = new ChargeBar()
    this.coinBurst = new CoinBurst()
    this.botDrama = new BotDrama()
    this.zoomControls = new ChartZoomControls((levelIndex) => {
      this.chartRenderer.setVisiblePoints(ZOOM_LEVELS[levelIndex]!)
    })
    this.activePlayHud = new ActivePlayHud({
      onClose: () => this.closePlay(),
    })
    this.touchZones = new TouchZones({
      onChargeStart: (dir) => this.startCharge(dir),
      onChargeRelease: (dir) => this.releaseCharge(dir),
      onChargeCancel: () => this.cancelCharge(),
    })

    // Add PnlFill into chart's masked container (clipped to chart area)
    this.chartRenderer.maskedContent.addChild(this.pnlFill.view)

    // Layer order (bottom to top)
    this.view.addChild(this.hud)
    this.view.addChild(this.chartRenderer)
    this.view.addChild(this.exitMarkerPool.view)
    this.view.addChild(this.entryMarker)
    this.view.addChild(this.zoomControls)
    this.view.addChild(this.chargeBar)
    this.view.addChild(this.coinBurst.view)
    this.view.addChild(this.botDrama)
    this.view.addChild(this.touchZones)
    this.view.addChild(this.activePlayHud) // above touchZones — they share bottom slot

    // Listen for state changes to update UI
    this.stateMachine.onStateChange((_from, to) => {
      this.touchZones.updateState(to)
      if (to === 'CHARGING') {
        this.chargeBar.show()
      } else {
        this.chargeBar.hide()
      }
    })

    // Audio controller — handles all audio events centrally
    this.audioController = new GameAudioController()

    // Screen shake on big win
    eventBus.on('play:close', this._onShakeClose)

    // Coin burst on profitable close
    eventBus.on('play:close', this._onCoinBurst)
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

    this.exitMarkerPool.view.position.set(0, HUD_TOTAL_HEIGHT)

    // Zoom controls — top-right of chart area
    this.zoomControls.position.set(width - 48, HUD_TOTAL_HEIGHT + 8)

    // Bot drama notifications — positioned in chart area, vertically centered
    this.botDrama.position.set(0, HUD_TOTAL_HEIGHT + chartHeight * 0.15)
    this.botDrama.resize(width)

    const chargeBarY = HUD_TOTAL_HEIGHT + chartHeight + CHART_PADDING_BOTTOM
    this.chargeBar.position.set(16, chargeBarY)
    this.chargeBar.resize(width - 32)

    const touchZoneY = height - TOUCH_ZONE_HEIGHT
    this.touchZones.position.set(8, touchZoneY)
    this.touchZones.resize(width - 16, TOUCH_ZONE_HEIGHT - 8)

    // ActivePlayHud shares bottom slot with touch zones
    this.activePlayHud.position.set(8, touchZoneY)
    this.activePlayHud.resize(width - 16, TOUCH_ZONE_HEIGHT - 8)
  }

  onEnter(): void {
    soundManager.play('chart_ambient')
    this.audioController.startHeartbeat()
  }

  /** Expose internal components for tutorial overlay integration */
  getTouchZones(): TouchZones { return this.touchZones }
  getActivePlayHud(): ActivePlayHud { return this.activePlayHud }
  getChartGen(): ChartGenerator { return this.chartGen }

  /** Set callback for match end — screen transition deferred to avoid destroying mid-update */
  setOnMatchEnd(callback: (result: MatchResult) => void): void {
    this._onMatchEnd = callback
  }

  update(dt: number): void {
    if (this._matchEnded) return

    // Convert PixiJS dt (ticker units) to milliseconds
    const dtMs = (dt / 60) * 1000

    // Update match time and countdown (logic layer)
    this.matchTime += dtMs
    this.remainingSeconds -= dtMs / 1000
    if (this.remainingSeconds < 0) this.remainingSeconds = 0

    // Phase 4: Get pacer signal + rubber band multiplier
    const signalStrength = this.chartPacer.getSignalStrength(this.matchTime)
    for (let i = 0; i < this.bots.length; i++) {
      this._botBankrollBuffer[i] = this.bots[i]!.getBankroll()
    }
    this.rubberBand.update(dtMs, this.playManager.getBankroll(), this._botBankrollBuffer)
    const volatilityMultiplier = this.rubberBand.getMultiplier()

    // Chart generation with adaptive params
    this.chartGen.tick(dtMs, { signalStrength, volatilityMultiplier })
    this.chartRenderer.update()

    // Burst state — emit event on activation, update chart visuals
    const burstState = this.chartGen.getBurstState()
    if (burstState.active && !this._wasBurstActive) {
      eventBus.emit('chart:burst', {
        multiplier: burstState.multiplier,
        durationTicks: VOLATILITY.BURST_DURATION_TICKS,
      })
    }
    this._wasBurstActive = burstState.active
    this.chartRenderer.setBurstActive(burstState.active)

    const currentPrice = this.chartGen.getCurrentPrice()

    // HUD timer
    this.hud.setTimer(this.remainingSeconds)

    // Check match end
    if (this.remainingSeconds <= 0) {
      this.handleMatchEnd(currentPrice)
      return
    }

    // Bot updates — build price buffer once, loop all bots
    this.buildBotPriceBuffer()
    for (const bot of this.bots) {
      const botAction = bot.update(dtMs, this._botPriceBuffer, this.matchTime)
      if (botAction) {
        this.applyBotAction(bot, botAction)
      }
    }

    // Leaderboard update — mutate preallocated entries in-place
    this._leaderboardEntries[0]!.bankroll = this.playManager.getBankroll()
    for (let i = 0; i < this.bots.length; i++) {
      this._leaderboardEntries[i + 1]!.bankroll = this.bots[i]!.getBankroll()
    }
    this.hud.updateLeaderboard(this._leaderboardEntries)

    // Charging update
    if (this.isCharging) {
      const holdMs = this.matchTime - this.chargeStartTime
      const charge = calculateCharge(holdMs, this.playManager.getBankroll())
      this.chargeBar.update(charge)
    }

    // Live P&L update + heartbeat intensity (dead-band throttled)
    if (this.stateMachine.getState() === 'PLAY_OPEN') {
      const pnl = this.playManager.getLivePnL(currentPrice)
      this.activePlayHud.updatePnL(pnl)

      // Position markers track with chart
      this.entryMarker.updatePosition(this.chartRenderer)
      this.pnlFill.redraw(this.chartRenderer)

      const bankroll = this.playManager.getBankroll()
      const intensity = bankroll > 0 ? Math.min(Math.abs(pnl) / (bankroll * 0.3), 1) : 0
      if (Math.abs(intensity - this._lastHeartbeatIntensity) > 0.02) {
        this._lastHeartbeatIntensity = intensity
        this.audioController.setHeartbeatIntensity(intensity)
      }
    } else if (this._lastHeartbeatIntensity !== 0) {
      this._lastHeartbeatIntensity = 0
      this.audioController.setHeartbeatIntensity(0)
    }

    // Exit markers fade independently of play state
    this.exitMarkerPool.update(this.matchTime, this.chartRenderer)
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
      const buffer = this.chartGen.getBuffer()
      const entryPointTime = buffer[buffer.length - 1]!.time
      this.entryMarker.show(currentPrice, entryPointTime)
      this.pnlFill.show(currentPrice, entryPointTime, this.chargeDirection)
      eventBus.emit('play:enter', play)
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
      this.pnlFill.clear()
      const buffer = this.chartGen.getBuffer()
      const exitPointTime = buffer[buffer.length - 1]!.time
      this.exitMarkerPool.addExit(exitPointTime, currentPrice, result.pnl, this.matchTime)
      eventBus.emit('play:close', result)
    }
  }

  private applyBotAction(bot: BotPlayer, action: BotAction): void {
    if (action.type === 'enter') {
      eventBus.emit('bot:enter', {
        botName: bot.getName(),
        direction: action.direction,
        sizePercent: action.sizePercent,
      })
    } else {
      eventBus.emit('bot:close', { botName: bot.getName() })
      // Pre-settlement bankroll = current bankroll minus the P&L just settled
      const preBankroll = bot.getBankroll() - action.result.pnl
      eventBus.emit('bot:close:result', {
        botName: bot.getName(),
        pnl: action.result.pnl,
        sizePercent: preBankroll > 0 ? action.result.size / preBankroll : 0,
      })
    }
  }

  private buildBotPriceBuffer(): void {
    const buffer = this.chartGen.getBuffer()
    this._botPriceBuffer.length = buffer.length
    for (let i = 0; i < buffer.length; i++) {
      this._botPriceBuffer[i] = buffer[i]!.price
    }
  }

  private shakeGameLayer(): void {
    const layer = this._gameLayer!
    gsap.killTweensOf(layer.position)
    gsap.to(layer.position, {
      x: 5,
      duration: 0.025,
      repeat: 7,
      yoyo: true,
      ease: 'sine.inOut',
      onComplete: () => {
        layer.position.x = 0
      },
    })
  }

  private handleMatchEnd(currentPrice: number): void {
    if (this._matchEnded) return
    this._matchEnded = true

    // Auto-close player play
    if (this.stateMachine.getState() === 'PLAY_OPEN') {
      this.closePlay()
    }
    if (this.stateMachine.getState() === 'CHARGING') {
      this.cancelCharge()
    }

    // Safety: unconditionally clear visual overlays
    this.entryMarker.hide()
    this.pnlFill.clear()
    this.exitMarkerPool.reset()

    // Disable touch zones to prevent post-match interactions
    this.touchZones.disable()

    // Auto-close all bot plays
    for (const bot of this.bots) {
      bot.forceClose(currentPrice, this.matchTime)
    }

    // Build participant results
    const playerStats = calculateMatchStats(
      this.playManager.getHistory(),
      GAME_CONFIG.STARTING_BANKROLL,
    )

    const participants: ParticipantResult[] = [
      {
        name: 'You',
        color: PLAYER_COLOR,
        bankroll: this.playManager.getBankroll(),
        stats: playerStats,
        isPlayer: true,
      },
      ...this.bots.map(b => ({
        name: b.getName(),
        color: b.getColor(),
        bankroll: b.getBankroll(),
        stats: b.getStats(),
        isPlayer: false,
      })),
    ]

    // Sort by bankroll descending
    participants.sort((a, b) => b.bankroll - a.bankroll)

    const playerRank = participants.findIndex(p => p.isPlayer) + 1

    const result: MatchResult = {
      participants,
      playerRank,
      durationMs: this.matchTime,
    }

    // Save match result to history
    const rank2Bankroll = participants[1]?.bankroll ?? GAME_CONFIG.STARTING_BANKROLL
    this.matchHistory.saveResult({
      won: playerRank === 1,
      marginPercent: ((this.playManager.getBankroll() - rank2Bankroll) / GAME_CONFIG.STARTING_BANKROLL) * 100,
      timestamp: Date.now(),
    })

    eventBus.emit('match:end', result)

    // Defer screen transition to avoid destroying mid-update
    if (this._onMatchEnd) {
      const callback = this._onMatchEnd
      setTimeout(() => callback(result), 0)
    }
  }

  destroy(): void {
    // Clean up event listeners
    this.audioController.destroy()
    eventBus.off('play:close', this._onShakeClose)
    eventBus.off('play:close', this._onCoinBurst)
    soundManager.stop('chart_ambient')
    if (this._gameLayer) gsap.killTweensOf(this._gameLayer.position)

    this.hud.destroy()
    this.touchZones.destroy()
    this.activePlayHud.destroy()
    this.coinBurst.destroy()
    this.botDrama.destroy()
    this.view.destroy({ children: true })
  }
}
