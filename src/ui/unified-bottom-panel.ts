import { Container, Graphics, Text, FederatedPointerEvent } from 'pixi.js'
import type { Direction, PlayMode, PlayState } from '../game/types'
import { COLORS } from './styles/colors'
import { SUBHEADING_STYLE, CAPTION_STYLE } from './styles/typography'

const ZONE_GAP = 8
const ZONE_BORDER_RADIUS = 12
const ZONE_BORDER_WIDTH = 2
const SWIPE_CANCEL_THRESHOLD = -30 // deltaY < -30px = swipe up = cancel

export interface UnifiedBottomPanelEvents {
  onChargeStart: (direction: Direction) => void
  onChargeRelease: (direction: Direction) => void
  onChargeCancel: () => void
  onClose: () => void
  onAddonStart: () => void
  onAddonRelease: () => void
  onCloseChargeStart: () => void
  onCloseChargeRelease: () => void
}

export class UnifiedBottomPanel extends Container {
  private mode: PlayMode
  private leftZone = new Container()
  private rightZone = new Container()
  private leftBg = new Graphics()
  private rightBg = new Graphics()
  private leftArrow: Text
  private rightArrow: Text
  private leftLabel: Text
  private rightLabel: Text
  private leftSublabel: Text
  private rightSublabel: Text

  private activeDirection: Direction | null = null
  private zoneWidth = 0
  private zoneHeight = 0
  private currentState: PlayState = 'IDLE'
  private positionDirection: Direction = 1

  // Swipe-up cancel tracking
  private pointerStartY = 0
  private isPointerDown = false

  // Addon disabled state
  private addonDisabled = false

  constructor(
    mode: PlayMode,
    private readonly events: UnifiedBottomPanelEvents,
  ) {
    super()
    this.mode = mode

    // Left zone
    this.leftArrow = new Text({
      text: '\u25BC',
      style: { ...SUBHEADING_STYLE, fontSize: 24, fill: COLORS.NEGATIVE_RED },
    })
    this.leftArrow.anchor.set(0.5)

    this.leftLabel = new Text({
      text: 'DOWN',
      style: { ...SUBHEADING_STYLE, fill: COLORS.NEGATIVE_RED },
    })
    this.leftLabel.anchor.set(0.5)

    this.leftSublabel = new Text({
      text: 'HOLD to charge',
      style: CAPTION_STYLE,
    })
    this.leftSublabel.anchor.set(0.5)

    this.leftZone.addChild(this.leftBg, this.leftArrow, this.leftLabel, this.leftSublabel)
    this.leftZone.eventMode = 'static'
    this.leftZone.cursor = 'pointer'

    // Right zone
    this.rightArrow = new Text({
      text: '\u25B2',
      style: { ...SUBHEADING_STYLE, fontSize: 24, fill: COLORS.POSITIVE_GREEN },
    })
    this.rightArrow.anchor.set(0.5)

    this.rightLabel = new Text({
      text: 'UP',
      style: { ...SUBHEADING_STYLE, fill: COLORS.POSITIVE_GREEN },
    })
    this.rightLabel.anchor.set(0.5)

    this.rightSublabel = new Text({
      text: 'HOLD to charge',
      style: CAPTION_STYLE,
    })
    this.rightSublabel.anchor.set(0.5)

    this.rightZone.addChild(this.rightBg, this.rightArrow, this.rightLabel, this.rightSublabel)
    this.rightZone.eventMode = 'static'
    this.rightZone.cursor = 'pointer'

    this.addChild(this.leftZone, this.rightZone)
    this.bindEvents()
  }

  resize(width: number, height: number): void {
    this.zoneWidth = (width - ZONE_GAP) / 2
    this.zoneHeight = height

    // Left zone
    this.drawZoneBg(this.leftBg, this.zoneWidth, this.zoneHeight, COLORS.NEGATIVE_RED, false)
    this.leftArrow.position.set(this.zoneWidth / 2, this.zoneHeight * 0.3)
    this.leftLabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.55)
    this.leftSublabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.72)

    // Right zone
    this.rightZone.x = this.zoneWidth + ZONE_GAP
    this.drawZoneBg(this.rightBg, this.zoneWidth, this.zoneHeight, COLORS.POSITIVE_GREEN, false)
    this.rightArrow.position.set(this.zoneWidth / 2, this.zoneHeight * 0.3)
    this.rightLabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.55)
    this.rightSublabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.72)
  }

  /** Called when position direction is known (for TRADER mode label orientation) */
  setPositionDirection(direction: Direction): void {
    this.positionDirection = direction
  }

  /** Disable ADD ON zone when free bankroll < 1 */
  setAddonDisabled(disabled: boolean): void {
    if (this.addonDisabled === disabled) return
    this.addonDisabled = disabled
    if (this.currentState === 'PLAY_OPEN' && this.mode === 'TRADER') {
      this.updateTraderPlayOpenLayout()
    }
  }

  updateState(state: PlayState): void {
    this.currentState = state

    if (state === 'IDLE') {
      this.showIdleLayout()
    } else if (state === 'CHARGING') {
      this.showChargingLayout()
    } else if (state === 'PLAY_OPEN') {
      if (this.mode === 'ONE_SHOT') {
        // ONE_SHOT hides bottom panel — ActivePlayHud handles close button
        this.visible = false
        this.leftZone.eventMode = 'none'
        this.rightZone.eventMode = 'none'
      } else {
        this.showTraderPlayOpenLayout()
      }
    } else if (state === 'CHARGING_ADDON') {
      this.showChargingAddonLayout()
    } else if (state === 'CHARGING_CLOSE') {
      this.showChargingCloseLayout()
    }
  }

  private showIdleLayout(): void {
    this.visible = true
    this.activeDirection = null
    this.leftZone.eventMode = 'static'
    this.rightZone.eventMode = 'static'
    this.leftZone.alpha = 1
    this.rightZone.alpha = 1

    this.leftArrow.text = '\u25BC'
    this.leftArrow.style.fill = COLORS.NEGATIVE_RED
    this.leftLabel.text = 'DOWN'
    this.leftLabel.style.fill = COLORS.NEGATIVE_RED
    this.leftSublabel.text = 'HOLD to charge'
    this.drawZoneBg(this.leftBg, this.zoneWidth, this.zoneHeight, COLORS.NEGATIVE_RED, false)

    this.rightArrow.text = '\u25B2'
    this.rightArrow.style.fill = COLORS.POSITIVE_GREEN
    this.rightLabel.text = 'UP'
    this.rightLabel.style.fill = COLORS.POSITIVE_GREEN
    this.rightSublabel.text = 'HOLD to charge'
    this.drawZoneBg(this.rightBg, this.zoneWidth, this.zoneHeight, COLORS.POSITIVE_GREEN, false)
  }

  private showChargingLayout(): void {
    if (this.activeDirection === null) return

    const isDown = this.activeDirection === -1
    const activeBg = isDown ? this.leftBg : this.rightBg
    const activeSublabel = isDown ? this.leftSublabel : this.rightSublabel
    const color = isDown ? COLORS.NEGATIVE_RED : COLORS.POSITIVE_GREEN

    this.drawZoneBg(activeBg, this.zoneWidth, this.zoneHeight, color, true)
    activeSublabel.text = 'RELEASE TO LOCK IN'
  }

  private showTraderPlayOpenLayout(): void {
    this.visible = true
    this.leftZone.eventMode = 'static'
    this.rightZone.eventMode = 'static'
    this.leftZone.alpha = 1
    this.rightZone.alpha = 1

    this.updateTraderPlayOpenLayout()
  }

  private updateTraderPlayOpenLayout(): void {
    // Left = CLOSE zone
    this.leftArrow.text = '\u2715' // ✕
    this.leftArrow.style.fill = COLORS.NEGATIVE_RED
    this.leftLabel.text = 'CLOSE'
    this.leftLabel.style.fill = COLORS.NEGATIVE_RED
    this.leftSublabel.text = 'TAP=all HOLD=part'
    this.drawZoneBg(this.leftBg, this.zoneWidth, this.zoneHeight, COLORS.NEGATIVE_RED, false)

    // Right = ADD ON zone (same direction as position)
    const addonArrow = this.positionDirection === 1 ? '\u25B2' : '\u25BC'
    const addonColor = this.positionDirection === 1 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED
    this.rightArrow.text = addonArrow
    this.rightArrow.style.fill = addonColor
    this.rightLabel.text = 'ADD ON'
    this.rightLabel.style.fill = addonColor
    this.rightSublabel.text = 'HOLD to add size'

    if (this.addonDisabled) {
      this.rightZone.alpha = 0.3
      this.rightZone.eventMode = 'none'
      this.rightSublabel.text = 'No free bankroll'
    } else {
      this.rightZone.alpha = 1
      this.rightZone.eventMode = 'static'
    }
    this.drawZoneBg(this.rightBg, this.zoneWidth, this.zoneHeight, addonColor, false)
  }

  private showChargingAddonLayout(): void {
    const addonColor = this.positionDirection === 1 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED
    this.drawZoneBg(this.rightBg, this.zoneWidth, this.zoneHeight, addonColor, true)
    this.rightSublabel.text = 'RELEASE to add'
  }

  private showChargingCloseLayout(): void {
    this.drawZoneBg(this.leftBg, this.zoneWidth, this.zoneHeight, COLORS.NEGATIVE_RED, true)
    this.leftSublabel.text = 'RELEASE to close %'
  }

  private drawZoneBg(g: Graphics, w: number, h: number, color: number, active: boolean): void {
    g.clear()
    g.roundRect(0, 0, w, h, ZONE_BORDER_RADIUS)
    g.fill({ color: COLORS.DARK_CARD, alpha: active ? 0.9 : 0.6 })
    g.roundRect(0, 0, w, h, ZONE_BORDER_RADIUS)
    g.stroke({ width: ZONE_BORDER_WIDTH, color, alpha: active ? 1 : 0.5 })
  }

  private bindEvents(): void {
    // Left zone
    this.leftZone.on('pointerdown', (e: FederatedPointerEvent) => {
      this.pointerStartY = e.globalY
      this.isPointerDown = true

      if (this.currentState === 'IDLE') {
        this.activeDirection = -1
        this.events.onChargeStart(-1)
      } else if (this.currentState === 'PLAY_OPEN' && this.mode === 'TRADER') {
        // Tap detection handled on pointerup
        this.events.onCloseChargeStart()
      }
    })
    this.leftZone.on('pointerup', () => {
      if (this.currentState === 'CHARGING' && this.activeDirection === -1) {
        this.events.onChargeRelease(-1)
      } else if (this.currentState === 'CHARGING_CLOSE') {
        this.events.onCloseChargeRelease()
      } else if (this.currentState === 'PLAY_OPEN' && this.mode === 'ONE_SHOT') {
        this.events.onClose()
      }
      this.isPointerDown = false
    })
    this.leftZone.on('pointerupoutside', () => this.handlePointerCancel())
    this.leftZone.on('pointercancel', () => this.handlePointerCancel())
    this.leftZone.on('pointermove', (e: FederatedPointerEvent) => this.checkSwipeCancel(e))

    // Right zone
    this.rightZone.on('pointerdown', (e: FederatedPointerEvent) => {
      this.pointerStartY = e.globalY
      this.isPointerDown = true

      if (this.currentState === 'IDLE') {
        this.activeDirection = 1
        this.events.onChargeStart(1)
      } else if (this.currentState === 'PLAY_OPEN' && this.mode === 'TRADER') {
        this.events.onAddonStart()
      }
    })
    this.rightZone.on('pointerup', () => {
      if (this.currentState === 'CHARGING' && this.activeDirection === 1) {
        this.events.onChargeRelease(1)
      } else if (this.currentState === 'CHARGING_ADDON') {
        this.events.onAddonRelease()
      }
      this.isPointerDown = false
    })
    this.rightZone.on('pointerupoutside', () => this.handlePointerCancel())
    this.rightZone.on('pointercancel', () => this.handlePointerCancel())
    this.rightZone.on('pointermove', (e: FederatedPointerEvent) => this.checkSwipeCancel(e))
  }

  private checkSwipeCancel(e: FederatedPointerEvent): void {
    if (!this.isPointerDown) return
    const deltaY = e.globalY - this.pointerStartY
    if (deltaY < SWIPE_CANCEL_THRESHOLD) {
      this.handlePointerCancel()
    }
  }

  private handlePointerCancel(): void {
    this.isPointerDown = false
    if (this.activeDirection !== null || this.currentState === 'CHARGING_ADDON' || this.currentState === 'CHARGING_CLOSE') {
      this.activeDirection = null
      this.events.onChargeCancel()
    }
  }

  /** Get world-space bounds of a zone for tutorial highlight cutout */
  getZoneBounds(direction: Direction): { x: number; y: number; width: number; height: number } {
    const zone = direction === -1 ? this.leftZone : this.rightZone
    const worldPos = zone.toGlobal({ x: 0, y: 0 })
    return {
      x: worldPos.x,
      y: worldPos.y,
      width: this.zoneWidth,
      height: this.zoneHeight,
    }
  }

  disable(): void {
    this.visible = false
    this.leftZone.eventMode = 'none'
    this.rightZone.eventMode = 'none'
  }

  destroy(): void {
    this.leftZone.removeAllListeners()
    this.rightZone.removeAllListeners()
    super.destroy({ children: true })
  }
}
