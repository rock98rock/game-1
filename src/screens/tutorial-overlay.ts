import { Container, Graphics, Text } from 'pixi.js'
import gsap from 'gsap'
import { TutorialStateMachine, type TutorialState } from '../game/tutorial-state'
import { eventBus } from '../core/event-bus'
import type { ChartGenerator } from '../game/chart-generator'
import type { UnifiedBottomPanel } from '../ui/unified-bottom-panel'
import type { ActivePlayHud } from '../ui/active-play-hud'
import { COLORS } from '../ui/styles/colors'
import { SUBHEADING_STYLE, BODY_STYLE, CAPTION_STYLE } from '../ui/styles/typography'

const DIM_ALPHA = 0.7
const CUTOUT_PADDING = 12
const FREE_PLAY_DURATION_MS = 30_000
const TUTORIAL_TICK_MULTIPLIER = 0.5

const DOTS_CACHE = [
  '\u25CB \u25CB \u25CB',
  '\u25CF \u25CB \u25CB',
  '\u25CF \u25CF \u25CB',
  '\u25CF \u25CF \u25CF',
]

interface TutorialOverlayDeps {
  touchZones: UnifiedBottomPanel
  activePlayHud: ActivePlayHud
  chartGen: ChartGenerator
  overlayLayer: Container
  onComplete: () => void
}

const INSTRUCTIONS: Partial<Record<TutorialState, string>> = {
  INTRO: 'Welcome to SCALPR!\nPredict if the chart goes UP or DOWN.',
  ROUND_1: 'HOLD the DOWN zone to charge your play',
  ROUND_2: 'Now try UP — HOLD and release',
  ROUND_3: 'TAP TO CLOSE to lock in your result',
  FREE_PLAY: 'Try on your own!',
}

export class TutorialOverlay {
  readonly view = new Container()
  private stateMachine: TutorialStateMachine
  private destroyed = false

  // UI elements
  private dimLayer = new Graphics()
  private instructionText: Text
  private progressDots: Text
  private skipButton: Container
  private feedbackText: Text

  // Deps
  private deps: TutorialOverlayDeps

  // Screen dimensions
  private screenWidth = 0
  private screenHeight = 0

  // Free play timer
  private _freePlayElapsed = 0
  private _freePlayActive = false

  // Event handlers — stored for cleanup
  private _onChargeStart = () => this.handleChargeStart()
  private _onPlayEnter = () => this.handlePlayEnter()
  private _onPlayClose = () => this.handlePlayClose()

  // GSAP tweens — stored for cleanup
  private _introTween: gsap.core.Tween | null = null
  private _feedbackTween: gsap.core.Tween | null = null
  private _roundTween: gsap.core.Tween | null = null
  private _freePlayFadeTween: gsap.core.Tween | null = null

  constructor(deps: TutorialOverlayDeps) {
    this.deps = deps

    this.stateMachine = new TutorialStateMachine((state) => {
      if (!this.destroyed) this.onStateChange(state)
    })

    // Instruction text
    this.instructionText = new Text({
      text: INSTRUCTIONS.INTRO!,
      style: {
        ...SUBHEADING_STYLE,
        fontSize: 20,
        fill: COLORS.WHITE,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: 300,
      },
    })
    this.instructionText.anchor.set(0.5)

    // Progress dots
    this.progressDots = new Text({
      text: DOTS_CACHE[0]!,
      style: { ...BODY_STYLE, fontSize: 16, fill: COLORS.WHITE },
    })
    this.progressDots.anchor.set(0.5)

    // Feedback text (brief success messages)
    this.feedbackText = new Text({
      text: '',
      style: { ...SUBHEADING_STYLE, fontSize: 18, fill: COLORS.POSITIVE_GREEN },
    })
    this.feedbackText.anchor.set(0.5)
    this.feedbackText.alpha = 0

    // Skip button
    this.skipButton = new Container()
    const skipBg = new Graphics()
    const skipText = new Text({
      text: 'Skip Tutorial',
      style: { ...CAPTION_STYLE, fontSize: 14, fill: COLORS.MUTED_GRAY },
    })
    skipText.anchor.set(0.5)
    this.skipButton.addChild(skipBg, skipText)
    this.skipButton.eventMode = 'static'
    this.skipButton.cursor = 'pointer'
    this.skipButton.on('pointerdown', () => this.skip())

    this.view.addChild(this.dimLayer, this.instructionText, this.progressDots, this.feedbackText, this.skipButton)

    // Wire events
    eventBus.on('charge:start', this._onChargeStart)
    eventBus.on('play:enter', this._onPlayEnter)
    eventBus.on('play:close', this._onPlayClose)

    // Slow down chart for tutorial
    deps.chartGen.setTickMultiplier(TUTORIAL_TICK_MULTIPLIER)

    // Start with INTRO, auto-advance after delay
    this._introTween = gsap.delayedCall(2.5, () => {
      if (!this.destroyed && this.stateMachine.state === 'INTRO') {
        this.stateMachine.advance()
      }
    })
  }

  resize(width: number, height: number): void {
    this.screenWidth = width
    this.screenHeight = height

    this.instructionText.style.wordWrapWidth = width - 60
    this.instructionText.position.set(width / 2, height * 0.12)

    this.progressDots.position.set(width / 2, height * 0.20)

    this.feedbackText.position.set(width / 2, height * 0.26)

    // Skip button at bottom
    const skipBg = this.skipButton.getChildAt(0) as Graphics
    const skipText = this.skipButton.getChildAt(1) as Text
    const btnW = 140
    const btnH = 36
    skipBg.clear()
    skipBg.roundRect(0, 0, btnW, btnH, 8)
    skipBg.fill({ color: COLORS.DARK_CARD, alpha: 0.8 })
    skipText.position.set(btnW / 2, btnH / 2)
    this.skipButton.position.set(width / 2 - btnW / 2, height - btnH - 16)

    this.drawDimLayer()
  }

  update(dtMs: number): void {
    if (this.destroyed) return

    if (this._freePlayActive) {
      this._freePlayElapsed += dtMs
      if (this._freePlayElapsed >= FREE_PLAY_DURATION_MS) {
        this._freePlayActive = false
        this.stateMachine.advance() // → COMPLETE
      }
    }
  }

  private onStateChange(state: TutorialState): void {
    const instruction = INSTRUCTIONS[state]
    if (instruction) {
      this.instructionText.text = instruction
    }

    this.progressDots.text = DOTS_CACHE[Math.min(this.stateMachine.currentRound, 3)]!

    switch (state) {
      case 'ROUND_1':
        this.drawHighlight(-1)
        break
      case 'ROUND_2':
        this.drawHighlight(1)
        break
      case 'ROUND_3':
        this.drawCloseButtonHighlight()
        break
      case 'FREE_PLAY':
        this.enterFreePlay()
        break
      case 'COMPLETE':
        this.complete()
        break
    }
  }

  private handleChargeStart(): void {
    if (this.stateMachine.state === 'ROUND_1') {
      this.showFeedback('Great! Release to enter your play.')
    }
  }

  private handlePlayEnter(): void {
    if (this.stateMachine.state === 'ROUND_2') {
      this.showFeedback('Watch your P&L change with the chart')
      this._roundTween?.kill()
      this._roundTween = gsap.delayedCall(4, () => {
        if (!this.destroyed && this.stateMachine.state === 'ROUND_2') {
          this.stateMachine.advance() // → ROUND_3
        }
      })
    }
  }

  private handlePlayClose(): void {
    if (this.stateMachine.state === 'ROUND_1') {
      this.showFeedback('Nice! Now try UP.')
      this._roundTween?.kill()
      this._roundTween = gsap.delayedCall(1.0, () => {
        if (!this.destroyed && this.stateMachine.state === 'ROUND_1') {
          this.stateMachine.advance() // → ROUND_2 (play is closed, UP zone is active)
        }
      })
    } else if (this.stateMachine.state === 'ROUND_3') {
      this.showFeedback('Nice! You locked in your result.')
      this._roundTween?.kill()
      this._roundTween = gsap.delayedCall(1.5, () => {
        if (!this.destroyed && this.stateMachine.state === 'ROUND_3') {
          this.stateMachine.advance() // → FREE_PLAY
        }
      })
    }
  }

  private enterFreePlay(): void {
    this._freePlayActive = true
    this._freePlayElapsed = 0

    // Remove overlay visuals, let player play freely
    this.dimLayer.clear()
    this.skipButton.visible = false
    this.progressDots.visible = false

    // Restore normal chart speed
    this.deps.chartGen.setTickMultiplier(1.0)

    // Fade instruction out after brief display
    this._freePlayFadeTween = gsap.to(this.instructionText, {
      alpha: 0,
      duration: 1.5,
      delay: 2,
    })
  }

  private complete(): void {
    this.deps.chartGen.setTickMultiplier(1.0)
    this.cleanup()
    // Defer to avoid destroying screen mid-frame
    setTimeout(() => this.deps.onComplete(), 0)
  }

  private skip(): void {
    this.stateMachine.skip()
  }

  private showFeedback(text: string): void {
    this._feedbackTween?.kill()
    this.feedbackText.text = text
    this.feedbackText.alpha = 1
    this._feedbackTween = gsap.to(this.feedbackText, {
      alpha: 0,
      duration: 0.5,
      delay: 2,
    })
  }

  private drawDimLayer(): void {
    this.dimLayer.clear()

    if (this.stateMachine.state === 'FREE_PLAY' || this.stateMachine.state === 'COMPLETE') {
      return
    }

    this.dimLayer.rect(0, 0, this.screenWidth, this.screenHeight)
    this.dimLayer.fill({ color: 0x000000, alpha: DIM_ALPHA })
  }

  private drawHighlight(direction: -1 | 1): void {
    const bounds = this.deps.touchZones.getZoneBounds(direction)

    this.dimLayer.clear()

    // Full screen dim with cutout hole
    this.dimLayer.rect(0, 0, this.screenWidth, this.screenHeight)
    this.dimLayer.fill({ color: 0x000000, alpha: DIM_ALPHA })
    this.dimLayer.roundRect(
      bounds.x - CUTOUT_PADDING,
      bounds.y - CUTOUT_PADDING,
      bounds.width + CUTOUT_PADDING * 2,
      bounds.height + CUTOUT_PADDING * 2,
      16,
    )
    this.dimLayer.cut()
  }

  private drawCloseButtonHighlight(): void {
    const pos = this.deps.activePlayHud.getCloseButtonWorldPosition()

    this.dimLayer.clear()

    this.dimLayer.rect(0, 0, this.screenWidth, this.screenHeight)
    this.dimLayer.fill({ color: 0x000000, alpha: DIM_ALPHA })
    this.dimLayer.roundRect(
      pos.x - 80,
      pos.y - 30,
      160,
      60,
      12,
    )
    this.dimLayer.cut()
  }

  private cleanup(): void {
    eventBus.off('charge:start', this._onChargeStart)
    eventBus.off('play:enter', this._onPlayEnter)
    eventBus.off('play:close', this._onPlayClose)
    this._introTween?.kill()
    this._feedbackTween?.kill()
    this._roundTween?.kill()
    this._freePlayFadeTween?.kill()
    this.destroyed = true

    // Remove from parent
    if (this.view.parent) {
      this.view.parent.removeChild(this.view)
    }
    this.view.destroy({ children: true })
  }

  destroy(): void {
    if (this.destroyed) return
    this.deps.chartGen.setTickMultiplier(1.0)
    this.cleanup()
  }
}
