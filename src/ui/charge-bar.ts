import { Container, Graphics, Text } from 'pixi.js'
import type { ChargeState } from '../game/types'
import { COLORS } from './styles/colors'
import { MONO_STYLE, CAPTION_STYLE } from './styles/typography'
import { formatCoins, formatPercent } from '../utils/formatters'
import { detectThresholdCrossing, triggerHaptic } from '../utils/haptics'

const BAR_HEIGHT = 32
const BAR_BORDER_RADIUS = 6
const THRESHOLD_POSITIONS = [0.10, 0.25, 0.50, 1.00]

export class ChargeBar extends Container {
  private bg = new Graphics()
  private fill_ = new Graphics()
  private thresholdMarkers = new Graphics()
  private chargeText: Text
  private barWidth = 0

  // Throttle text updates
  private _lastText = ''
  private _lastThreshold = 0

  constructor() {
    super()

    this.chargeText = new Text({
      text: '',
      style: { ...MONO_STYLE, fontSize: 14 },
    })
    this.chargeText.anchor.set(0.5)

    this.addChild(this.bg, this.fill_, this.thresholdMarkers, this.chargeText)
    this.visible = false
  }

  resize(width: number): void {
    this.barWidth = width

    // Background track
    this.bg.clear()
    this.bg.roundRect(0, 0, width, BAR_HEIGHT, BAR_BORDER_RADIUS)
    this.bg.fill({ color: COLORS.DARK_GRAY, alpha: 0.5 })

    // Threshold tick marks
    this.thresholdMarkers.clear()
    for (const t of THRESHOLD_POSITIONS) {
      const x = t * width
      this.thresholdMarkers.moveTo(x, 0)
      this.thresholdMarkers.lineTo(x, BAR_HEIGHT)
      this.thresholdMarkers.stroke({ width: 1, color: COLORS.MUTED_GRAY, alpha: 0.4 })
    }

    this.chargeText.position.set(width / 2, BAR_HEIGHT / 2)
  }

  update(charge: ChargeState): void {
    // Haptic feedback on threshold crossing
    const crossed = detectThresholdCrossing(this._lastThreshold, charge.threshold)
    if (crossed !== null) {
      triggerHaptic(crossed)
    }
    this._lastThreshold = charge.threshold

    // Fill bar
    const fillWidth = Math.max(0, (charge.percent / 100) * this.barWidth)
    this.fill_.clear()
    if (fillWidth > 0) {
      this.fill_.roundRect(0, 0, fillWidth, BAR_HEIGHT, BAR_BORDER_RADIUS)
      this.fill_.fill({ color: COLORS.ELECTRIC_BLUE, alpha: 0.8 })
    }

    // Text (throttled)
    const text = charge.threshold > 0
      ? `Charging: ${formatCoins(charge.absoluteSize)} (${formatPercent(charge.threshold)})`
      : 'Charging...'
    if (text !== this._lastText) {
      this._lastText = text
      this.chargeText.text = text
    }
  }

  show(): void {
    this.visible = true
  }

  hide(): void {
    this.visible = false
    this._lastText = ''
    this._lastThreshold = 0
  }
}
