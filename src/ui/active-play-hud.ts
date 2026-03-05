import { Container, Graphics, Text, TextStyle } from 'pixi.js'
import gsap from 'gsap'
import type { Direction, OpenPlay } from '../game/types'
import { COLORS } from './styles/colors'
import {
  SUBHEADING_STYLE,
  CAPTION_STYLE,
  MONO_STYLE,
} from './styles/typography'
import { formatCoins, formatPnL, formatPercent } from '../utils/formatters'

const PANEL_PADDING = 12
const PANEL_BORDER_RADIUS = 12
const CLOSE_BUTTON_HEIGHT = 44
const ROW_GAP = 8

// P&L amplification thresholds (absolute coin values)
const PNL_THRESHOLDS = [500, 1000, 2000, 5000]
// Shake config — tighter for compact panel
const SHAKE_MAX_OFFSET = 2
const SHAKE_PNL_SCALE = 5000 // P&L at which shake is at max

// Compact P&L style (28px instead of 36px for bottom panel)
const PNL_COMPACT_STYLE = new TextStyle({
  fontFamily: '"Roboto Mono", monospace',
  fontSize: 28,
  fontWeight: '700',
  fill: COLORS.WHITE,
})

interface ActivePlayHudEvents {
  onClose: () => void
}

export class ActivePlayHud extends Container {
  private bg = new Graphics()
  private header: Text
  private pnlText: Text
  private detailText: Text
  private closeButton = new Container()
  private closeBg = new Graphics()
  private closeText: Text

  private panelWidth = 0
  private panelHeight = 0

  // Throttle text updates
  private _lastPnl = ''
  private _lastPnlPositive: boolean | null = null
  private _lastPnlColor = -1

  // P&L amplification state
  private _shakeOffset = { x: 0, y: 0 }
  private _pnlBaseX = 0
  private _pnlBaseY = 0
  private _lastThresholdIndex = -1
  private _shakeRng = 0

  constructor(private readonly events: ActivePlayHudEvents) {
    super()

    // Row 1 left: direction arrow + label (e.g. "▲ UP")
    this.header = new Text({
      text: '',
      style: SUBHEADING_STYLE,
    })

    // Row 1 right: P&L number (compact 28px, right-aligned)
    this.pnlText = new Text({
      text: '+0',
      style: PNL_COMPACT_STYLE,
    })
    this.pnlText.anchor.set(1, 0) // right-aligned

    // Row 2: entry + size on one line
    this.detailText = new Text({
      text: '',
      style: CAPTION_STYLE,
    })
    this.detailText.anchor.set(0.5, 0)

    // Row 3: close button
    this.closeText = new Text({
      text: 'TAP TO CLOSE',
      style: { ...MONO_STYLE, fontSize: 14 },
    })
    this.closeText.anchor.set(0.5)

    this.closeButton.addChild(this.closeBg, this.closeText)
    this.closeButton.eventMode = 'static'
    this.closeButton.cursor = 'pointer'
    this.closeButton.on('pointerdown', () => this.events.onClose())

    this.addChild(this.bg, this.header, this.pnlText, this.detailText, this.closeButton)
    this.visible = false
  }

  resize(width: number, height: number): void {
    this.panelWidth = width
    this.panelHeight = height

    // Background — match touch zone style
    this.bg.clear()
    this.bg.roundRect(0, 0, width, height, PANEL_BORDER_RADIUS)
    this.bg.fill({ color: COLORS.DARK_CARD, alpha: 0.6 })

    // Row 1: direction label (left) + P&L (right)
    const row1Y = PANEL_PADDING
    this.header.position.set(PANEL_PADDING, row1Y)
    this._pnlBaseX = width - PANEL_PADDING
    this._pnlBaseY = row1Y
    this.pnlText.position.set(this._pnlBaseX, this._pnlBaseY)

    // Row 2: entry + size centered
    const row2Y = row1Y + 40 + ROW_GAP
    this.detailText.position.set(width / 2, row2Y)

    // Row 3: close button at bottom
    const btnY = height - CLOSE_BUTTON_HEIGHT - PANEL_PADDING
    this.closeBg.clear()
    this.closeBg.roundRect(PANEL_PADDING, btnY, width - PANEL_PADDING * 2, CLOSE_BUTTON_HEIGHT, 8)
    this.closeBg.fill({ color: COLORS.DARK_CARD, alpha: 0.8 })
    this.closeText.position.set(width / 2, btnY + CLOSE_BUTTON_HEIGHT / 2)
  }

  /** Show with initial play data */
  show(play: OpenPlay): void {
    this.visible = true

    const arrow = play.direction === 1 ? '\u25B2' : '\u25BC'
    const dirLabel = play.direction === 1 ? 'UP' : 'DOWN'
    this.header.text = `${arrow} ${dirLabel}`
    this.header.style.fill = play.direction === 1 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED

    this.detailText.text = `Entry: ${play.entryPrice.toFixed(2)}  \u00B7  ${formatCoins(play.size)} (${formatPercent(play.sizePercent)})`
  }

  /** Update P&L every frame (throttled text assignment) */
  updatePnL(pnl: number): void {
    const absPnl = Math.abs(pnl)
    const formatted = formatPnL(Math.round(pnl))
    if (formatted !== this._lastPnl) {
      this._lastPnl = formatted
      this.pnlText.text = formatted

      // Update close button label text
      const closeLabel = pnl >= 0
        ? `Take profit: ${formatted}`
        : `Cut loss: ${formatted}`
      this.closeText.text = closeLabel
    }

    // Per-frame shake — intensity scales with |P&L|
    const shakeIntensity = Math.min(absPnl / SHAKE_PNL_SCALE, 1) * SHAKE_MAX_OFFSET
    if (shakeIntensity > 0.2) {
      // Simple deterministic pseudo-random per frame (no Math.random in hot path)
      this._shakeRng = (this._shakeRng * 1103515245 + 12345) & 0x7fffffff
      this._shakeOffset.x = ((this._shakeRng % 200) / 100 - 1) * shakeIntensity
      this._shakeRng = (this._shakeRng * 1103515245 + 12345) & 0x7fffffff
      this._shakeOffset.y = ((this._shakeRng % 200) / 100 - 1) * shakeIntensity
    } else {
      this._shakeOffset.x = 0
      this._shakeOffset.y = 0
    }
    this.pnlText.position.set(
      this._pnlBaseX + this._shakeOffset.x,
      this._pnlBaseY + this._shakeOffset.y,
    )

    // Threshold pulse — scale bump when crossing a new threshold
    let thresholdIndex = -1
    for (let i = PNL_THRESHOLDS.length - 1; i >= 0; i--) {
      if (absPnl >= PNL_THRESHOLDS[i]!) {
        thresholdIndex = i
        break
      }
    }
    if (thresholdIndex > this._lastThresholdIndex) {
      this._lastThresholdIndex = thresholdIndex
      gsap.killTweensOf(this.pnlText.scale)
      this.pnlText.scale.set(1.3)
      gsap.to(this.pnlText.scale, {
        x: 1, y: 1,
        duration: 0.3,
        ease: 'back.out(2)',
      })
    }

    // Color intensity — deeper red/green as magnitude increases
    const isPositive = pnl >= 0
    if (this._lastPnlPositive !== isPositive) {
      this._lastPnlPositive = isPositive
      const btnY = this.panelHeight - CLOSE_BUTTON_HEIGHT - PANEL_PADDING
      this.closeBg.clear()
      this.closeBg.roundRect(PANEL_PADDING, btnY, this.panelWidth - PANEL_PADDING * 2, CLOSE_BUTTON_HEIGHT, 8)
      this.closeBg.fill({ color: COLORS.DARK_CARD, alpha: 0.8 })
      this.closeBg.stroke({ width: 2, color: isPositive ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED })
    }
    // Gradual color intensity based on magnitude — only write when changed
    const colorIntensity = Math.min(absPnl / 3000, 1)
    let newColor: number
    if (isPositive) {
      const r = Math.round(0x44 - colorIntensity * 0x44)
      const g = Math.round(0xaa + colorIntensity * (0xff - 0xaa))
      const b = Math.round(0x66 + colorIntensity * (0x88 - 0x66))
      newColor = (r << 16) | (g << 8) | b
    } else {
      const r = Math.round(0xaa + colorIntensity * (0xff - 0xaa))
      const g = 0x44
      const b = Math.round(0x44 + colorIntensity * (0x66 - 0x44))
      newColor = (r << 16) | (g << 8) | b
    }
    if (newColor !== this._lastPnlColor) {
      this._lastPnlColor = newColor
      this.pnlText.style.fill = newColor
    }
  }

  getCloseButtonWorldPosition(): { x: number; y: number } {
    const btnY = this.panelHeight - CLOSE_BUTTON_HEIGHT - PANEL_PADDING
    return this.toGlobal({
      x: this.panelWidth / 2,
      y: btnY + CLOSE_BUTTON_HEIGHT / 2,
    })
  }

  hide(): void {
    this.visible = false
    this._lastPnl = ''
    this._lastPnlPositive = null
    this._lastPnlColor = -1
    this._lastThresholdIndex = -1
    this._shakeOffset.x = 0
    this._shakeOffset.y = 0
    gsap.killTweensOf(this.pnlText.scale)
    this.pnlText.scale.set(1)
  }

  destroy(): void {
    this.closeButton.removeAllListeners()
    gsap.killTweensOf(this.pnlText.scale)
    super.destroy({ children: true })
  }
}
